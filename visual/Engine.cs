using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace EvidenceRoom;

internal sealed record EngineEvent(string Type, string Message);
internal sealed record Frame(JsonElement State, List<EngineEvent> Events);

internal sealed class Engine(string binary, string directory) : IDisposable
{
    private Process? current;
    private Task<string>? stderr;
    public bool HasSave => File.Exists(Path.Combine(directory, "caseclosed.save"));

    private Process Spawn(params string[] args)
    {
        var info = new ProcessStartInfo(binary)
        {
            WorkingDirectory = directory, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false),
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        foreach (var arg in args) info.ArgumentList.Add(arg);
        return Process.Start(info) ?? throw new InvalidOperationException("Mercury could not start.");
    }

    public async Task<JsonElement> Catalog()
    {
        using var job = Spawn("--visual-catalog");
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        var error = job.StandardError.ReadToEndAsync(timeout.Token);
        var lines = await job.StandardOutput.ReadToEndAsync(timeout.Token);
        await job.WaitForExitAsync(timeout.Token);
        if (job.ExitCode != 0) throw new InvalidOperationException(await error);
        var item = Decode(lines.Trim());
        if (item.Type != "catalog") throw new InvalidOperationException("The engine did not return its case catalog.");
        return Parse(item.Message);
    }

    public async Task<Frame> Open(string level, string? scenario, string? code)
    {
        var args = new List<string> { "--visual-protocol", "--level", level };
        if (!string.IsNullOrWhiteSpace(code)) args.AddRange(["--code", code.Trim()]);
        else if (!string.IsNullOrWhiteSpace(scenario)) args.AddRange(["--scenario", scenario]);
        Stop();
        current = Spawn(args.ToArray());
        stderr = current.StandardError.ReadToEndAsync();
        return await ReadFrame();
    }

    public async Task<Frame> Command(string command)
    {
        if (current is null || current.HasExited) throw new InvalidOperationException("Open a new case first.");
        await current.StandardInput.WriteLineAsync(command);
        await current.StandardInput.FlushAsync();
        return await ReadFrame();
    }

    private async Task<Frame> ReadFrame()
    {
        var job = current ?? throw new InvalidOperationException("No active case.");
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        var events = new List<EngineEvent>();
        while (await job.StandardOutput.ReadLineAsync(timeout.Token) is string line)
        {
            var item = Decode(line);
            if (item.Type == "snapshot") return new Frame(Parse(item.Message), events);
            events.Add(item);
        }
        var message = events.LastOrDefault(item => item.Type == "error")?.Message;
        throw new InvalidOperationException(message ?? (stderr is null ? null : await stderr) ?? "The case ended unexpectedly.");
    }

    private static EngineEvent Decode(string line)
    {
        var item = Parse(line);
        return new(item.GetProperty("type").GetString()!, item.GetProperty("message").GetString()!);
    }

    private static JsonElement Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    public void Stop()
    {
        var job = current;
        current = null;
        stderr = null;
        if (job is null) return;
        if (!job.HasExited)
        {
            job.StandardInput.Close();
            if (!job.WaitForExit(350)) job.Kill();
        }
        job.Dispose();
    }

    public void Dispose() => Stop();
}
