using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        using var form = new Form {
            Text = "Squad Arc   /   0.4",
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            MinimumSize = new Size(920, 660), Size = new Size(1320,900),
            StartPosition = FormStartPosition.CenterScreen,
            WindowState = FormWindowState.Maximized,
            BackColor = Color.FromArgb(15,23,26)
        };
        var view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = form.BackColor };
        form.Controls.Add(view);
        using var overlay=new Overlay(form,()=>{
            if(!view.IsDisposed)view.CoreWebView2?.PostWebMessageAsString("toggle");
        });
        form.Shown += async (_,_) => {
            try {
                var app = Path.Combine(AppContext.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(app,"index.html")))
                    throw new FileNotFoundException("Рядом с программой нужна папка web.");
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SquadArc","WebView");
                var env = await CoreWebView2Environment.CreateAsync(null,data);
                await view.EnsureCoreWebView2Async(env);
                var core = view.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.SetVirtualHostNameToFolderMapping("squadarc.local",app,CoreWebView2HostResourceAccessKind.DenyCors);
                core.NavigationStarting += (_,e) => {
                    overlay.ClearAim();
                    e.Cancel = !e.Uri.StartsWith("https://squadarc.local/");
                };
                core.ProcessFailed += (_,_)=>overlay.ClearAim();
                core.WebMessageReceived += (_,e)=>{
                    if(e.Source!="https://squadarc.local/index.html")return;
                    if(e.WebMessageAsJson=="\"ready\"")
                        core.PostWebMessageAsString(overlay.HasHotkey?"hotkey":"nohotkey");
                    else overlay.Read(e.WebMessageAsJson);
                };
                core.Navigate("https://squadarc.local/index.html");
            } catch(Exception e) {
                if (!form.IsDisposed) MessageBox.Show(form,e.Message,"Squad Arc");
            }
        };
        Application.Run(form);
    }
}
