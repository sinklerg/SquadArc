using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        using var instance=new Mutex(true,@"Local\SquadArc.MapClient",out var first);
        if(!first)return;
        using var stop=new CancellationTokenSource();
        using var client=new HttpClient { Timeout=TimeSpan.FromSeconds(35),MaxResponseContentBufferSize=24*1024*1024 };
        ApplicationConfiguration.Initialize();
        using var form = new Form {
            Text = "Squad Arc   /   0.5",
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            MinimumSize = new Size(920, 660), Size = new Size(1320,900),
            StartPosition = FormStartPosition.CenterScreen,
            BackColor = Color.FromArgb(16,16,16)
        };
        var view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = form.BackColor };
        form.Controls.Add(view);
        form.FormClosing+=(_,_)=>stop.Cancel();
        using var overlay=new Overlay(form,()=>{
            if(!view.IsDisposed)view.CoreWebView2?.PostWebMessageAsString("toggle");
        });
        form.Shown += async (_,_) => {
            try {
                var app = Path.Combine(AppContext.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(app,"index.html")))
                    throw new FileNotFoundException("Рядом с программой нужна папка web.");
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SquadArc","WebView");
                var options=new CoreWebView2EnvironmentOptions("--disk-cache-size=4194304");
                var env = await CoreWebView2Environment.CreateAsync(null,data,options);
                await view.EnsureCoreWebView2Async(env);
                var core = view.CoreWebView2;
                var library=new MapLibrary(AppContext.BaseDirectory,client);
                var token=stop.Token;
                bool busy=false;
                var progress=new Progress<MapNotice>(msg=>{
                    if(!token.IsCancellationRequested && !view.IsDisposed)
                        core.PostWebMessageAsJson(JsonSerializer.Serialize(msg));
                });
                async Task Sync(string id){
                    if(busy)return;
                    busy=true;
                    try{await Task.Run(()=>library.Sync(id,progress,token),token);}
                    catch(OperationCanceledException) when(token.IsCancellationRequested){}
                    catch(Exception){
                        if(!token.IsCancellationRequested)
                            core.PostWebMessageAsJson("""{"type":"complete","error":"Проверьте доступ к папке карт."}""");
                    }finally{busy=false;}
                }
                void AdjustMemory(bool focused){
                    if(view.IsDisposed||token.IsCancellationRequested)return;
                    bool minimized=form.WindowState==FormWindowState.Minimized;
                    view.Visible=!minimized;
                    try{
                        core.MemoryUsageTargetLevel=focused&&!minimized?
                            CoreWebView2MemoryUsageTargetLevel.Normal:CoreWebView2MemoryUsageTargetLevel.Low;
                    }catch(NotImplementedException){ /* Older WebView2 runtimes. */ }
                }
                form.Resize+=(_,_)=>AdjustMemory(form.ContainsFocus);
                form.Activated+=(_,_)=>AdjustMemory(true);
                form.Deactivate+=(_,_)=>AdjustMemory(false);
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
                    if(e.WebMessageAsJson.StartsWith("\"maps:",StringComparison.Ordinal)){
                        _ = Sync(e.TryGetWebMessageAsString()[5..]);
                    }else if(e.WebMessageAsJson=="\"ready\"")
                        core.PostWebMessageAsString(overlay.HasHotkey?"hotkey":"nohotkey");
                    else overlay.Read(e.WebMessageAsJson);
                };
                core.Navigate("https://squadarc.local/index.html");
            } catch(Exception e) {
#if ISOLATED
                File.WriteAllText(Path.Combine(AppContext.BaseDirectory,"error.log"),e.ToString());
#else
                if (!form.IsDisposed) MessageBox.Show(form,e.Message,"Squad Arc");
#endif
            }
        };
        Application.Run(form);
    }
}
