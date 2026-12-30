using System;
using System.Drawing;

internal static class PainterTest
{
    static Frame Audio()
    {
        return Frame.Parse("v11 live volume 61 6 12 0 top-right primary standard 96 #58DAF4 1800 100 28");
    }

    static void Check(bool ok, string message)
    {
        if (!ok) throw new Exception(message);
    }

    static Color Pixel(Bitmap canvas, float x, float y)
    {
        return canvas.GetPixel((int)(x * canvas.Width / 300), (int)(y * canvas.Height / 132));
    }

    static void CheckMix()
    {
        Frame frame = Audio();
        frame.Field = "balance";
        frame.Accent = "#E476AD";
        foreach (int max in new[] { 2, 8, 12, 16 })
        {
            frame.Max = max;
            for (int i = 0; i <= max; ++i)
            {
                frame.Balance = i;
                using (var image = Painter.Draw(new Size(450, 198), frame, 61, i))
                {
                    float marker = 276 - 252f * i / max;
                    Check(Pixel(image, marker, 108).ToArgb() == Color.FromArgb(228,118,173).ToArgb(),
                          "Custom accent or orientation mismatch at step " + i);
                }
            }
        }
    }

    static void CheckMotion()
    {
        Frame frame = Audio();
        frame.Volume = 100;
        using (var blank = Painter.Draw(new Size(450,198),frame,0,6))
        using (var middle = Painter.Draw(new Size(450,198),frame,50,6))
        using (var full = Painter.Draw(new Size(450,198),frame,100,6))
        {
            Check(Pixel(blank,70,61).B < 100 && Pixel(middle,70,61).B > 200, "Volume animation start");
            Check(Pixel(middle,210,61).B < 100 && Pixel(full,210,61).B > 200, "Volume animation end");
            Check(Pixel(full,45,61).ToArgb() != Pixel(full,230,61).ToArgb(), "Missing volume gradient");
        }
        frame.Field = "balance";
        frame.Balance = 12;
        using (var moving = Painter.Draw(new Size(450,198), frame, 100, 7.5f))
            Check(Pixel(moving,118.5f,108).ToArgb() == Color.FromArgb(98,230,250).ToArgb(), "Fractional mix during animation");
    }

    static void CheckModes()
    {
        foreach (int dpi in new[] {96,120,144,192,240})
        foreach (string size in new[] {"compact","standard","large"})
        {
            var bounds = Layout.Bounds(new Rectangle(0,0,3840,2160),dpi,size,"top-right",28);
            var frame = Audio();
            frame.Mode = "preview";
            frame.Volume = 64;
            using (var preview = Painter.Draw(bounds.Size,frame,64,8))
            {
                Check(preview.Size == bounds.Size && preview.GetPixel(0,0).A == 0, "Rounded corners or bounds");
                int labelPixels = 0;
                for(int y = 13; y < 26; y++)
                for(int x = 102; x < 191; x++)
                    if (Pixel(preview,x,y).R > 145) labelPixels++;
                Check(labelPixels > 15, "Missing simulated preview label");
            }
            frame.Mode = frame.Field = "battery";
            foreach(int charge in new[] {0,5,10,20})
            {
                frame.Battery = charge;
                using(var warning = Painter.Draw(bounds.Size,frame,0,0))
                {
                    Check((Pixel(warning,22,61).R > 140) == (charge > 0), "Battery meter");
                    Check(Pixel(warning,85,61).R < 100, "Battery bar exceeded charge");
                }
            }
        }
    }

    public static void Main(string[] args)
    {
        switch (args[0])
        {
            case "mix": CheckMix(); break;
            case "motion": CheckMotion(); break;
            case "modes": CheckModes(); break;
            default: throw new ArgumentException("Unknown test");
        }
        Console.WriteLine("PASS " + args[0]);
    }
}
