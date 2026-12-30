using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;

internal static class Painter
{
    static readonly Color White = Hex("F5F8FB"), Teal = Hex("62E6FA"), Muted = Hex("A8B6C5");
    static Color Hex(string hex)
    {
        return ColorTranslator.FromHtml("#" + hex);
    }

    static GraphicsPath Round(float x, float y, float w, float h, float r)
    {
        var p = new GraphicsPath();
        float d = Math.Min(2 * r, Math.Min(w, h));
        p.AddArc(x, y, d, d, 180, 90);
        p.AddArc(x + w - d, y, d, d, 270, 90);
        p.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        p.AddArc(x, y + h - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    static void Box(Graphics g, Color c, float x, float y, float w, float h, float radius)
    {
        if (w <= 0 || h <= 0)
            return;
        using (var p = Round(x, y, w, h, radius))
        using (var b = new SolidBrush(c))
            g.FillPath(b, p);
    }

    static void Text(Graphics g, string s, float x, float y, float size, Color ink, string face = "Segoe UI Semibold", StringAlignment align = StringAlignment.Near, float spacing = 0)
    {
        using (var f = new Font(face, size, FontStyle.Regular, GraphicsUnit.Pixel))
        using (var b = new SolidBrush(ink))
        using (var fmt = (StringFormat)StringFormat.GenericTypographic.Clone())
        {
            fmt.LineAlignment = StringAlignment.Center;
            fmt.Alignment = align;
            fmt.FormatFlags |= StringFormatFlags.NoClip;
            if (spacing == 0)
            {
                g.DrawString(s, f, b, new PointF(x, y), fmt);
                return;
            }

            foreach (char ch in s)
            {
                string v = ch.ToString();
                g.DrawString(v, f, b, new PointF(x, y), fmt);
                x += g.MeasureString(v, f, 100, fmt).Width + spacing;
            }
        }
    }

    static Pen Stroke(Color c, float w)
    {
        return new Pen(c, w)
        {
            StartCap = LineCap.Round,
            EndCap = LineCap.Round,
            LineJoin = LineJoin.Round
        };
    }

    static void Headset(Graphics g, Color ink)
    {
        using (var p = Stroke(ink, 1.9f))
        {
            g.DrawArc(p, 26.5f, 22.5f, 18, 18, 180, 180);
            g.DrawLine(p, 26.5f, 31.5f, 26.5f, 36);
            g.DrawLine(p, 44.5f, 31.5f, 44.5f, 36);
            using (var left = Round(26.5f, 31.5f, 4.8f, 9, 2))
                g.DrawPath(p, left);
            using (var right = Round(39.7f, 31.5f, 4.8f, 9, 2))
                g.DrawPath(p, right);
        }
    }

    static void Gamepad(Graphics g, Color ink)
    {
        using (var p = Stroke(ink, 1.35f))
        using (var path = new GraphicsPath())
        {
            path.AddBezier(20, 84, 21, 81, 24, 82, 26.5f, 82.5f);
            path.AddBezier(26.5f, 82.5f, 29, 82, 32, 81, 33, 84);
            path.AddBezier(33, 84, 37, 96, 32, 94, 30, 90);
            path.AddLine(30, 90, 23, 90);
            path.AddBezier(23, 90, 21, 94, 16, 96, 20, 84);
            path.CloseFigure();
            g.DrawPath(p, path);
            g.DrawLine(p, 21.6f, 86, 24.8f, 86);
            g.DrawLine(p, 23.2f, 84.4f, 23.2f, 87.6f);
            Box(g, ink, 28, 85.8f, 1.65f, 1.65f, 1);
            Box(g, ink, 30.2f, 84.2f, 1.65f, 1.65f, 1);
        }
    }

    static void Voice(Graphics g, Color ink)
    {
        using (var p = Stroke(ink, 1.4f))
        using (var mic = Round(272.5f, 79.8f, 5.6f, 9.2f, 2.8f))
        {
            g.DrawPath(p, mic);
            g.DrawArc(p, 269.8f, 80.7f, 11, 11, 0, 180);
            g.DrawLine(p, 275.3f, 92, 275.3f, 94.3f);
            g.DrawLine(p, 272.7f, 94.3f, 277.9f, 94.3f);
        }
    }

    static Color Blend(Color a, Color b, float amount)
    {
        return Color.FromArgb((int)(a.R + (b.R - a.R) * amount), (int)(a.G + (b.G - a.G) * amount), (int)(a.B + (b.B - a.B) * amount));
    }

    static void DrawPanel(Graphics g)
    {
        Box(g, Color.FromArgb(60, 0, 0, 0), 1, 4, 298, 127, 16);
        Box(g, Color.FromArgb(80, 0, 0, 0), 2, 3, 296, 126, 15);
        using (var body = Round(2, 1, 296, 126, 14))
        using (var fill = new LinearGradientBrush(new Point(-2, -2), new Point(118, 234), Hex("1B242F"), Hex("0A0D13")))
        using (var outline = new Pen(Hex("45515F"), 0.82f))
        {
            g.FillPath(fill, body);
            g.DrawPath(outline, body);
        }
    }

    static void Header(Graphics g, Color ink, Color tile, string title, int percent, bool preview)
    {
        Box(g, tile, 18, 14, 35, 35, 10);
        Headset(g, ink);
        Text(g, "A50", 63, 19.8f, 10, ink, "Segoe UI Semibold", StringAlignment.Near, 1.15f);
        Text(g, "X", 87, 19.8f, 10, ink);
        if (preview)
            Text(g, "SIMULATED PREVIEW", 102, 19.8f, 9, White);
        Text(g, title, 62, 37.3f, 16, White);
        Text(g, percent.ToString(), 262, 30.5f, 39, White, "Segoe UI Semibold", StringAlignment.Far);
        Text(g, "%", 282, 37.5f, 20, ink, "Segoe UI Semibold", StringAlignment.Far);
    }

    static void Meter(Graphics g, float percent, Color start, Color end)
    {
        Box(g, Hex("35404D"), 18, 58, 264, 5.5f, 3);
        float w = 264 * percent / 100f;
        if (w < 0.01f)
            return;
        using (var fill = new LinearGradientBrush(new PointF(18, 0), new PointF(18 + w, 0), start, end))
        using (var shape = Round(18, 58, w, 5.5f, 3))
            g.FillPath(fill, shape);
    }

    static void DrawBalance(Graphics g, Frame frame, float balance, Color accent)
    {
        bool adjusting = frame.Field == "balance";
        int center = frame.Max / 2;
        int offset = frame.Balance - center;
        string mix = offset == 0 ? "Center" : (offset > 0 ? "Game +" : "Voice +") + Math.Abs(offset);
        Color game = adjusting && offset > 0 ? accent : Muted;
        Color voice = adjusting && offset < 0 ? accent : Muted;
        Gamepad(g, game);
        Voice(g, voice);
        Text(g, "GAME", 40, 87, 10.6f, game, "Segoe UI Semibold", StringAlignment.Near, 0.7f);
        Text(g, "VOICE", 231, 87, 10.6f, voice, "Segoe UI Semibold", StringAlignment.Near, 0.7f);
        Text(g, mix, 150, 86, 15, adjusting ? accent : White, "Segoe UI Semibold", StringAlignment.Center);
        // G HUB's larger mix values point toward Game, on the left.
        float step = 252f / frame.Max;
        float x = 150 - step * (balance - center);
        Box(g, Hex("435160"), 24, 107, 252, 2, 1);
        Box(g, adjusting ? accent : Hex("8BAEC1"), Math.Min(150, x), 106.5f, Math.Abs(x - 150), 3, 1.5f);
        for (int i = -center; i <= center; i++)
        {
            float tick = 150 + i * step;
            if (i == 0)
                Box(g, Hex("C6D3DF"), tick - 0.8f, 101.5f, 1.6f, 13, 0.8f);
            else if (Math.Abs(i) == center)
                Box(g, Hex("8295A9"), tick - 0.8f, 104.5f, 1.6f, 7, 0.8f);
            else
            {
                bool highlighted = tick > Math.Min(x, 150) && tick < Math.Max(x, 150);
                Box(g, highlighted ? White : Hex("8698AB"), tick - 1.5f, 106.5f, 3, 3, 1.5f);
            }
        }

        Box(g, Hex("10161F"), x - 6.5f, 101.5f, 13, 13, 7);
        Box(g, adjusting ? accent : Hex("DEE9F0"), x - 4.6f, 103.4f, 9.2f, 9.2f, 5);
    }

    static void DrawAudio(Graphics g, Frame frame, float volume, float balance)
    {
        // The existing Ice cyan preference selects the approved blue-to-cyan palette.
        bool ice = string.Equals(frame.Accent, "#58DAF4", StringComparison.OrdinalIgnoreCase);
        Color accent = ice ? Teal : ColorTranslator.FromHtml(frame.Accent);
        bool active = frame.Field == "volume";
        Color tile = ice ? Hex("163A45") : Blend(Hex("111923"), accent, 0.18f);
        Header(g, active ? accent : Muted, active ? tile : Hex("25303E"), "Device volume", frame.Volume, frame.Mode == "preview");
        Color start = ice ? Hex("219EEC") : Blend(accent, Hex("101A31"), 0.30f);
        Color end = ice ? Hex("61F0F2") : accent;
        Meter(g, volume, active ? start : Hex("678299"), active ? end : Hex("ABC0D2"));
        DrawBalance(g, frame, balance, accent);
    }

    static void DrawBattery(Graphics g, int battery)
    {
        Color amber = Hex("FFC16A");
        Header(g, amber, Hex("403024"), "Headset battery", battery, false);
        Meter(g, battery, Hex("E8883C"), amber);
        Text(g, "Low battery", 18, 84, 15, amber);
        Text(g, "Place the headset on its charging dock.", 18, 105, 13, White, "Segoe UI");
    }

    internal static Bitmap Draw(Size size, Frame frame, float volume, float balance)
    {
        var bmp = new Bitmap(size.Width, size.Height, PixelFormat.Format32bppPArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.ScaleTransform(size.Width / 300f, size.Height / 132f);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            DrawPanel(g);
            if (frame.Mode == "battery")
                DrawBattery(g, frame.Battery);
            else
                DrawAudio(g, frame, volume, balance);
        }

        return bmp;
    }
}
