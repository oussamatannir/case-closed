using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace EvidenceRoom;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var verify = args.Length == 2 && args[0] == "--verify" ? Path.GetFullPath(args[1]) : null;
        using var window = new EvidenceWindow(verify);
        Application.Run(window);
    }
}

internal sealed partial class EvidenceWindow : Form
{
    private const string LocalUrl = "https://evidence.local/";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly WebView2 view = new() { Dock = DockStyle.Fill };
    private readonly string bundle = AppContext.BaseDirectory;
    private readonly string workspace;
    private readonly string? verify;
    private Engine? engine;
    private bool busy;

    public EvidenceWindow(string? verify)
    {
        this.verify = verify;
        workspace = verify is null
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CaseClosed", "EvidenceRoom")
            : Path.Combine(verify, "game");
        Text = "Case Closed — The Evidence Room";
        Size = new Size(1440, 960);
        MinimumSize = new Size(670, 580);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(22, 27, 24);
        Controls.Add(view);
        Shown += async (_, _) => await Initialize();
    }

    private async Task Initialize()
    {
        try
        {
            CopyData("data");
            CopyData("scenarios");
            engine = new Engine(Path.Combine(bundle, "engine", "CaseClosed.exe"), workspace);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(workspace, "webview"));
            await view.EnsureCoreWebView2Async(environment);
            var web = view.CoreWebView2;
            web.SetVirtualHostNameToFolderMapping("evidence.local", Path.Combine(bundle, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.Settings.AreDevToolsEnabled = false;
            web.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith(LocalUrl, StringComparison.Ordinal);
            web.NewWindowRequested += (_, e) => e.Handled = true;
            web.WebMessageReceived += Receive;
            if (verify is not null) web.NavigationCompleted += (_, _) => BeginInvoke(async () => await VerifyUi(verify));
            web.Navigate(LocalUrl + "index.html");
        }
        catch (Exception error)
        {
            if (verify is not null)
            {
                Directory.CreateDirectory(verify);
                File.WriteAllText(Path.Combine(verify, "FAIL.txt"), error.ToString());
                Environment.ExitCode = 1;
                Close();
            }
            else
            {
                MessageBox.Show(this, error.Message + "\n\nThe Windows app uses Microsoft Edge WebView2.", Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }
    }

    private void CopyData(string name)
    {
        var target = Directory.CreateDirectory(Path.Combine(workspace, name)).FullName;
        foreach (var file in Directory.EnumerateFiles(Path.Combine(bundle, "engine", name), "*.txt"))
        {
            var destination = Path.Combine(target, Path.GetFileName(file));
            if (!File.Exists(destination) || !File.ReadAllBytes(file).AsSpan().SequenceEqual(File.ReadAllBytes(destination)))
                File.Copy(file, destination, true);
        }
    }

    private async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (busy || engine is null || !e.Source.StartsWith(LocalUrl, StringComparison.Ordinal)) return;
        busy = true;
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var request = doc.RootElement;
            var kind = request.GetProperty("kind").GetString();
            string? Read(string name) => request.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
                ? value.GetString() : null;
            switch (kind)
            {
                case "ready":
                    Send(new { kind = "catalog", scenarios = await engine.Catalog(), hasSave = engine.HasSave });
                    break;
                case "open":
                    var level = Read("level");
                    if (level is not ("easy" or "medium" or "hard")) level = "medium";
                    Send(new { kind = "frame", entrance = "scene", frame = await engine.Open(level, Read("scenario"), Read("code")), hasSave = engine.HasSave });
                    break;
                case "resume":
                    if (!engine.HasSave) throw new InvalidOperationException("There is no saved investigation yet.");
                    await engine.Open("medium", null, null);
                    var restored = await engine.Command("load");
                    if (!restored.Events.Any(item => item.Type == "load"))
                        throw new InvalidOperationException(restored.Events.LastOrDefault()?.Message ?? "The saved investigation could not be restored.");
                    Send(new { kind = "frame", entrance = "board", frame = restored, hasSave = engine.HasSave });
                    break;
                case "command":
                    var command = Read("command") ?? "";
                    if (!CommandPattern().IsMatch(command)) throw new InvalidOperationException("Unknown investigation action.");
                    Send(new { kind = "frame", frame = await engine.Command(command), hasSave = engine.HasSave });
                    break;
                case "copy":
                    var code = Read("code") ?? "";
                    if (!CodePattern().IsMatch(code)) throw new InvalidOperationException("There is no case code to copy.");
                    Clipboard.SetText(code);
                    Send(new { kind = "notice", message = "Case code copied." });
                    break;
                case "menu":
                    engine.Stop();
                    Send(new { kind = "menu", hasSave = engine.HasSave });
                    break;
            }
        }
        catch (Exception error)
        {
            Send(new { kind = "error", message = error is OperationCanceledException ? "The Mercury engine did not respond in time." : error.Message });
        }
        finally { busy = false; }
    }

    private void Send(object payload)
    {
        if (!IsDisposed && view.CoreWebView2 is not null)
            view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(payload, JsonOptions));
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        engine?.Dispose();
        base.OnFormClosing(e);
    }

    [GeneratedRegex(@"\A(?:(?:ask|accuse|go) [a-z0-9_]+|yes|no|hint|save)\z")]
    private static partial Regex CommandPattern();

    [GeneratedRegex(@"\ACC-[EMH]-[0-9A-Z]{6}\z")]
    private static partial Regex CodePattern();
}
