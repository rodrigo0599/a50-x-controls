using System;
using System.Drawing;

class GeometryTest
{
    static void Check(bool condition)
    {
        if (!condition)
            throw new Exception("Native geometry or parser check failed");
    }

    static void Main()
    {
        int count = 0;
        var areas = new[]
        {
            new Rectangle(42, -150, 1600, 900),
            new Rectangle(-3840, 50, 3840, 2110),
            new Rectangle(0, 0, 120, 53)
        };
        foreach (var area in areas)
            foreach (int dpi in new[]
            {
                96,
                120,
                144,
                192,
                240
            }

            )
                foreach (int margin in new[]
                {
                    0,
                    120
                }

                )
                    foreach (var size in new[]
                    {
                        "compact",
                        "standard",
                        "large"
                    }

                    )
                        foreach (var position in new[]
                        {
                            "top-right",
                            "top-center",
                            "top-left",
                            "bottom-right",
                            "bottom-center",
                            "bottom-left"
                        }

                        )
                        {
                            var result = Layout.Bounds(area, dpi, size, position, margin);
                            Check(area.Contains(result) && result.Width > 0 && result.Height > 0);
                            if (position.EndsWith("center"))
                                Check(Math.Abs((result.Left + result.Right) - (area.Left + area.Right)) <= 1);
                            count++;
                        }

        var valid = "v11 preview volume 64 8 12 0 top-right primary standard 96 #58DAF4 1800 100 28";
        Check(Frame.Parse(valid) != null && Frame.Parse(valid).Mode == "preview");
        Check(Frame.Parse(valid.Replace("64", "101")) == null);
        Check(Frame.Parse(valid.Replace("8 12", "15 12")) == null);
        Check(Frame.Parse(valid.Replace("top-right", "outside")) == null);
        Console.WriteLine(count + " placements");
    }
}
