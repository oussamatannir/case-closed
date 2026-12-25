using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace EvidenceRoom;

internal sealed partial class EvidenceWindow
{
    private async Task VerifyUi(string directory)
    {
        try
        {
            await Until("!document.querySelector('#open').disabled");
            await CaptureUi(directory, "01-title");
            var scenarios = await Read<string[]>("Array.from(document.querySelector('#scenario').options).map(o=>o.value).filter(Boolean)");
            Require(scenarios.Length == 8, "Expected eight playable scenarios.");
            await Script("document.querySelector('#level').value='easy'");
            await SelectScenario("the_snitch");
            Require(await Read<bool>("document.querySelector('#level option[value=easy]').disabled"), "Scenario difficulty restrictions were ignored.");
            Require(await Read<string>("document.querySelector('#level').value") == "medium", "Case picker did not select an available difficulty.");
            foreach (var scenario in scenarios)
            {
                await SelectScenario(scenario);
                await ClickUi("open");
                await WaitForScreen("scene");
                if (scenario == "leaked_final")
                {
                    await Task.Delay(3450);
                    Require(await Read<bool>("document.querySelector('#skip').getBoundingClientRect().bottom <= window.innerHeight"), "Opening button is below the fold.");
                    await CaptureUi(directory, "02-opening");
                }
                await ClickUi("skip");
                await WaitForScreen("board");
                Require(await Read<int>("document.querySelectorAll('.room').length") >= 4,
                    $"Map did not load for {scenario}.");
                Require(await Read<int>("document.querySelectorAll('[id^=accuse-]').length") >= 3,
                    $"Suspects did not load for {scenario}.");
                await ClickUi("brand");
                await WaitForScreen("menu");
            }

            await SelectScenario("leaked_final");
            await ClickUi("open");
            await WaitForScreen("scene");
            await ClickUi("skip");
            await WaitForScreen("board");
            await CaptureUi(directory, "03-board");
            var code = await Read<string>("document.querySelector('#top-code').textContent");
            var meter = "document.querySelector('#meters .meter b').textContent";
            var initial = await Read<string>(meter);
            await ClickUi("investigate");
            await Until($"{meter} !== {Js(initial)}");
            await ClickUi("show-people");
            var beforeAsk = await Read<string>(meter);
            var witness = await Read<string>("Array.from(document.querySelectorAll('[id^=ask-]')).at(-1).id");
            await ClickUi(witness);
            await Until($"{meter} !== {Js(beforeAsk)}");
            var beforeHint = await Read<string>("document.querySelector('#meters .meter:nth-child(2) b').textContent");
            await ClickUi("hint");
            await Until($"document.querySelector('#meters .meter:nth-child(2) b').textContent !== {Js(beforeHint)}");
            Require(await Read<int>("document.querySelectorAll('.note').length") >= 2, "Hint did not enter the notebook.");
            await ClickUi("show-time");
            Require(await Read<int>("document.querySelectorAll('#time-view thead th').length") == 6, "Timeline did not render.");
            await CaptureUi(directory, "04-timeline");

            var storedMeters = await Read<string>("document.querySelector('#meters').innerText");
            await ClickUi("top-save");
            await Until("document.querySelector('#toast').textContent.includes('Case saved')");
            await ClickUi("brand");
            await WaitForScreen("menu");
            await ClickUi("resume");
            await WaitForScreen("board");
            Require(await Read<string>("document.querySelector('#top-code').textContent") == code, "Resume changed the case code.");
            Require(await Read<string>("document.querySelector('#meters').innerText") == storedMeters, "Resume changed the score or actions.");
            await ClickUi("show-notes");
            Require(await Read<int>("document.querySelectorAll('.note').length") >= 2, "Resume lost notebook entries.");
            await ClickUi("show-people");
            var correct = await FindCulprit(code);
            await ClickUi("accuse-" + correct);
            await Until("document.querySelector('#confirmation').open");
            await ClickUi("confirm-no");
            await Until("!document.querySelector('#confirmation').open && !document.querySelector('#top-save').disabled");
            await ClickUi("accuse-" + correct);
            await Until("document.querySelector('#confirmation').open");
            await ClickUi("confirm-yes");
            await WaitForScreen("verdict");
            Require(await Read<string>("document.querySelector('#stamp').textContent") == "CASE CLOSED", "The win verdict was missing.");
            Require(await Read<int>("document.querySelectorAll('#proof li').length") >= 2, "Proof did not render.");
            Require(await Read<int>("document.querySelectorAll('#true-timeline tbody tr').length") >= 3, "True timeline did not render.");
            await CaptureUi(directory, "05-verdict");

            await ClickUi("replay-case");
            await WaitForScreen("scene");
            await ClickUi("skip");
            await WaitForScreen("board");
            Require(await Read<string>("document.querySelector('#top-code').textContent") == code, "Verdict replay did not preserve the case.");
            var wrong = await Read<string>($"Array.from(document.querySelectorAll('[id^=accuse-]')).find(e=>e.id!=={Js("accuse-"+correct)}).id");
            for (var i = 0; i < 2; i++)
            {
                await ClickUi("show-people");
                await ClickUi(wrong);
                await Until("document.querySelector('#confirmation').open");
                await ClickUi("confirm-yes");
                if (i == 0) await Until("document.querySelector('#meters .meter:nth-child(3) b').textContent === '1'");
            }
            await WaitForScreen("verdict");
            Require(await Read<string>("document.querySelector('#stamp').textContent") == "CASE COLD", "The loss verdict was missing.");

            await ClickUi("new-case");
            await WaitForScreen("menu");
            await Script($"document.querySelector('#replay').value={Js(code)}");
            await ClickUi("play-code");
            await WaitForScreen("scene");
            await ClickUi("skip");
            await WaitForScreen("board");
            Require(await Read<string>("document.querySelector('#top-code').textContent") == code, "Code entry did not reopen the case.");

            Size = new Size(740, 860);
            await Task.Delay(300);
            Require(await Read<bool>("document.documentElement.scrollWidth <= window.innerWidth"), "Narrow window overflows horizontally.");
            await CaptureUi(directory, "06-narrow-board");
            File.WriteAllText(Path.Combine(directory, "PASS.txt"),
                "All eight scenarios, animated opening, locations, witnesses, hints, notebook, timeline, save and resume, cancel, win, loss, replay, and narrow layout passed.");
        }
        catch (Exception error)
        {
            Environment.ExitCode = 1;
            File.WriteAllText(Path.Combine(directory, "FAIL.txt"), error.ToString());
            try { await CaptureUi(directory, "failure"); } catch { }
        }
        finally { Close(); }
    }

    private async Task<string> FindCulprit(string code)
    {
        using var oracle = new Engine(Path.Combine(bundle, "engine", "CaseClosed.exe"), workspace);
        var start = await oracle.Open("medium", null, code);
        var ids = start.State.GetProperty("people").EnumerateArray().Where(p => p.GetProperty("suspect").GetBoolean())
            .Select(p => p.GetProperty("id").GetString()!).Take(2);
        foreach (var id in ids)
        {
            await oracle.Command("accuse " + id);
            var result = await oracle.Command("yes");
            if (result.State.TryGetProperty("culprit", out var found)) return found.GetString()!;
        }
        throw new InvalidOperationException("Test fixture could not determine the expected verdict.");
    }

    private static string Js(string text) => JsonSerializer.Serialize(text);
    private static void Require(bool passed, string reason)
    {
        if (!passed) throw new InvalidOperationException(reason);
    }
    private Task<string> Script(string script) => view.CoreWebView2.ExecuteScriptAsync(script);
    private async Task<T> Read<T>(string script) => JsonSerializer.Deserialize<T>(await Script(script))!;
    private Task ClickUi(string id) => Script($"document.getElementById({Js(id)}).click()");
    private Task WaitForScreen(string id) => Until($"!document.getElementById({Js(id)}).hidden");
    private Task SelectScenario(string id) => Script(
        $"document.querySelector('#scenario').value={Js(id)};document.querySelector('#scenario').dispatchEvent(new Event('change'))");

    private async Task Until(string condition)
    {
        for (var i = 0; i < 150; i++)
        {
            if (await Read<bool>(condition)) return;
            await Task.Delay(45);
        }
        throw new TimeoutException("UI condition timed out: " + condition + ". Screen said: "
            + await Read<string>("document.querySelector('#toast').textContent"));
    }

    private async Task CaptureUi(string directory, string name)
    {
        Directory.CreateDirectory(directory);
        await Task.Delay(120);
        using var output = File.Create(Path.Combine(directory, name + ".png"));
        await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, output);
    }
}
