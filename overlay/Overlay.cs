using System;
using System.Diagnostics;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using FormsTimer = System.Windows.Forms.Timer;

internal sealed class Frame
{
    internal string Mode, Field, Position, Display, Size, Accent;
    internal int Volume, Balance, Max, Battery, Opacity, Duration, Animation, Margin;
    static bool Number(string text, int min, int max, out int n)
    {
        return int.TryParse(text, out n) && n >= min && n <= max;
    }

    internal static Frame Parse(string line)
    {
        string[] p = line.Split(' ');
        var f = new Frame();
        if (p.Length != 15 || p[0] != "v11" || !new[]
        {
            "live",
            "preview",
            "battery"
        }.Contains(p[1]) || !new[]
        {
            "volume",
            "balance",
            "battery"
        }.Contains(p[2]))
            return null;
        if (!Number(p[3], 0, 100, out f.Volume) || !Number(p[5], 2, 100, out f.Max) || f.Max % 2 != 0 || !Number(p[4], 0, f.Max, out f.Balance) || !Number(p[6], 0, 100, out f.Battery))
            return null;
        if (!new[]
        {
            "top-right",
            "top-center",
            "top-left",
            "bottom-right",
            "bottom-center",
            "bottom-left"
        }.Contains(p[7]) || !new[]
        {
            "standard",
            "compact",
            "large"
        }.Contains(p[9]))
            return null;
        if (!Number(p[10], 45, 100, out f.Opacity) || !System.Text.RegularExpressions.Regex.IsMatch(p[11], "^#[a-fA-F0-9]{6}$") || !Number(p[12], 500, 8000, out f.Duration) || !Number(p[13], 0, 350, out f.Animation) || !Number(p[14], 0, 120, out f.Margin))
            return null;
        f.Mode = p[1];
        f.Field = p[2];
        f.Position = p[7];
        f.Display = p[8];
        f.Size = p[9];
        f.Accent = p[11];
        return f;
    }
}

internal sealed class OverlayApp : ApplicationContext
{
    readonly PopupWindow window = new PopupWindow();
    readonly Control dispatch = new Control();
    readonly Stopwatch clock = Stopwatch.StartNew();
    readonly FormsTimer paint = new FormsTimer
    {
        Interval = 16
    }, hide = new FormsTimer();
    readonly object gate = new object ();
    string pending;
    bool posted;
    Frame frame;
    Rectangle bounds;
    float sourceVolume, sourceMix, currentVolume, currentMix;
    long animationStart, deadline;
    internal OverlayApp()
    {
        IntPtr handle = dispatch.Handle;
        paint.Tick += delegate
        {
            Render();
        };
        hide.Tick += delegate
        {
            long left = deadline - clock.ElapsedMilliseconds;
            if (left > 0)
            {
                hide.Interval = (int)left;
                return;
            }

            Hide();
        };
        var reader = new Thread(ReadPipe)
        {
            IsBackground = true
        };
        reader.Start();
    }

    void ReadPipe()
    {
        try
        {
            string line;
            while ((line = Console.ReadLine()) != null)
            {
                lock (gate)
                {
                    pending = line;
                    if (posted)
                        continue;
                    posted = true;
                }

                dispatch.BeginInvoke(new Action(Drain));
            }
        }
        catch (System.IO.IOException)
        {
        }
        finally
        {
            dispatch.BeginInvoke(new Action(ExitThread));
        }
    }

    void Drain()
    {
        string line;
        lock (gate)
        {
            line = pending;
            posted = false;
        }

        if (line == "hide")
        {
            Hide();
            return;
        }

        var next = Frame.Parse(line);
        if (next == null)
            return;
        bool first = !window.Visible || frame == null || frame.Mode != next.Mode;
        sourceVolume = first ? next.Volume : currentVolume;
        sourceMix = first ? next.Balance : currentMix;
        frame = next;
        animationStart = clock.ElapsedMilliseconds;
        deadline = animationStart + next.Duration;
        var screen = Layout.Display(next.Display);
        bounds = Layout.Bounds(screen.WorkingArea, Layout.Dpi(screen), next.Size, next.Position, next.Margin);
        hide.Stop();
        hide.Interval = next.Duration;
        hide.Start();
        if (first)
        {
            Render();
            Console.WriteLine("SHOWN " + next.Mode + " " + next.Position + " " + next.Volume + " " + next.Balance);
        }
        else if (!paint.Enabled)
            paint.Start();
    }

    void Render()
    {
        if (frame == null)
        {
            paint.Stop();
            return;
        }

        double t = frame.Animation == 0 ? 1 : Math.Min(1, (clock.ElapsedMilliseconds - animationStart) / (double)frame.Animation);
        float s = (float)(1 - Math.Pow(1 - t, 3));
        currentVolume = sourceVolume + (frame.Volume - sourceVolume) * s;
        currentMix = sourceMix + (frame.Balance - sourceMix) * s;
        using (var bmp = Painter.Draw(bounds.Size, frame, currentVolume, currentMix))
            window.Paint(bmp, bounds, frame.Opacity);
        if (t >= 1 || (sourceVolume == frame.Volume && sourceMix == frame.Balance))
            paint.Stop();
        else
            paint.Start();
    }

    void Hide()
    {
        hide.Stop();
        paint.Stop();
        if (window.Visible)
            Console.WriteLine("HIDDEN");
        window.Hide();
        frame = null;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            hide.Dispose();
            paint.Dispose();
            window.Dispose();
            dispatch.Dispose();
        }

        base.Dispose(disposing);
    }

    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
    [STAThread]
    public static void Main(string[] args)
    {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        if (args.Length == 1 && args[0] == "--displays")
        {
            foreach (var s in Screen.AllScreens)
                Console.WriteLine(Layout.ShortName(s) + " " + Layout.Dpi(s) + " " + s.Bounds.Width + "x" + s.Bounds.Height);
            return;
        }

        Application.EnableVisualStyles();
        using (var app = new OverlayApp())
            Application.Run(app);
    }
}
