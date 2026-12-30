using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

internal static class Layout
{
    [DllImport("user32.dll")]
    internal static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    static extern IntPtr MonitorFromPoint(Point point, uint flags);
    [DllImport("shcore.dll")]
    static extern int GetDpiForMonitor(IntPtr handle, int type, out uint x, out uint y);
    internal static Screen Display(string choice)
    {
        if (choice == "foreground")
            return Screen.FromHandle(GetForegroundWindow());
        foreach (Screen screen in Screen.AllScreens)
            if (ShortName(screen) == choice)
                return screen;
        return Screen.PrimaryScreen;
    }

    internal static string ShortName(Screen screen)
    {
        return screen.DeviceName.Substring(screen.DeviceName.LastIndexOf('\\') + 1).ToLowerInvariant();
    }

    internal static int Dpi(Screen screen)
    {
        uint x, y;
        IntPtr monitor = MonitorFromPoint(new Point(screen.Bounds.Left + 1, screen.Bounds.Top + 1), 2);
        return GetDpiForMonitor(monitor, 0, out x, out y) == 0 ? (int)x : 96;
    }

    internal static Rectangle Bounds(Rectangle area, int dpi, string size, string position, int margin)
    {
        double unit = dpi / 96.0, zoom = size == "large" ? 1.25 : size == "compact" ? 0.85 : 1;
        int w = Math.Max(1, Math.Min(area.Width, (int)Math.Round(300 * unit * zoom)));
        int h = Math.Max(1, Math.Min(area.Height, (int)Math.Round(132 * unit * zoom)));
        int inset = (int)Math.Round(margin * unit);
        int padX = Math.Min(inset, (area.Width - w) / 2), padY = Math.Min(inset, (area.Height - h) / 2);
        int x = position.EndsWith("left") ? area.Left + padX : position.EndsWith("right") ? area.Right - w - padX : area.Left + (area.Width - w) / 2;
        int y = position.StartsWith("top") ? area.Top + padY : area.Bottom - h - padY;
        return new Rectangle(x, y, w, h);
    }
}
