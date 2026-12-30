using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

internal sealed class PopupWindow : NativeWindow, IDisposable
{
    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    struct Blend
    {
        public byte op, flags, alpha, format;
    }

    [DllImport("user32.dll")]
    static extern bool UpdateLayeredWindow(IntPtr h, IntPtr dest, ref Point pos, ref Size size, IntPtr src, ref Point zero, uint color, ref Blend blend, uint flags);
    [DllImport("user32.dll")]
    static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int l, uint flags);
    [DllImport("user32.dll")]
    static extern bool ShowWindow(IntPtr h, int how);
    [DllImport("gdi32.dll")]
    static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")]
    static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
    [DllImport("gdi32.dll")]
    static extern bool DeleteObject(IntPtr o);
    [DllImport("gdi32.dll")]
    static extern bool DeleteDC(IntPtr dc);
    internal bool Visible { get; private set; }

    internal PopupWindow()
    {
        CreateHandle(new CreateParams { Caption = "A50 X Controls overlay", Style = unchecked((int)0x80000000), ExStyle = 0x08000000 | 0x00080000 | 0x00000080 | 0x00000020 | 0x8 });
    }

    internal void Paint(Bitmap bmp, Rectangle bounds, int opacity)
    {
        IntPtr dc = CreateCompatibleDC(IntPtr.Zero), image = bmp.GetHbitmap(Color.FromArgb(0)), prev = SelectObject(dc, image);
        var blend = new Blend
        {
            op = 0,
            alpha = (byte)Math.Round(opacity * 2.55),
            format = 1
        };
        Point pos = bounds.Location, zero = Point.Empty;
        Size size = bounds.Size;
        try
        {
            if (!UpdateLayeredWindow(Handle, IntPtr.Zero, ref pos, ref size, dc, ref zero, 0, ref blend, 2))
                throw new InvalidOperationException("Windows could not paint the layered window.");
        }
        finally
        {
            SelectObject(dc, prev);
            DeleteObject(image);
            DeleteDC(dc);
        }

        if (!Visible)
        {
            SetWindowPos(Handle, new IntPtr(-1), 0, 0, 0, 0, 0x0013);
            ShowWindow(Handle, 4);
            Visible = true;
        }
    }

    internal void Hide()
    {
        if (Visible)
        {
            ShowWindow(Handle, 0);
            Visible = false;
        }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x84)
        {
            m.Result = new IntPtr(-1);
            return;
        }

        if (m.Msg == 0x21)
        {
            m.Result = new IntPtr(3);
            return;
        }

        base.WndProc(ref m);
    }

    public void Dispose()
    {
        DestroyHandle();
    }
}
