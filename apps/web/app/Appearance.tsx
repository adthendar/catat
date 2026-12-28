"use client";
import { useMantineColorScheme, Modal, SegmentedControl } from "@mantine/core";
import { Palette } from "lucide-react";
import { useState, useEffect } from "react";
export function Appearance() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [open, show] = useState(false),
    [accent, select] = useState("madu");
  useEffect(() => {
    try {
      select(localStorage.getItem("catet-accent") || "madu");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
  }, [accent]);
  return (
    <>
      <button
        className="palette"
        type="button"
        aria-label="Tampilan"
        onClick={() => show(true)}
      >
        <Palette size={20} />
      </button>
      <Modal
        centered
        opened={open}
        onClose={() => show(false)}
        title="Tampilan"
      >
        <div className="appearance">
          <b>Tema</b>
          <SegmentedControl
            fullWidth
            value={colorScheme}
            onChange={(value) => setColorScheme(value as typeof colorScheme)}
            data={[
              { value: "light", label: "Terang" },
              { value: "dark", label: "Gelap" },
              { value: "auto", label: "Sistem" },
            ]}
          />
          <b>Warna aksen</b>
          <div>
            {["madu", "mint", "lili"].map((c, i) => (
              <button
                type="button"
                aria-pressed={accent === c}
                key={c}
                style={{ background: ["#ffca51", "#72e3c4", "#c0afff"][i] }}
                onClick={() => {
                  select(c);
                  try {
                    localStorage.setItem("catet-accent", c);
                  } catch {}
                }}
              >
                {["Madu", "Mint", "Lili"][i]}
              </button>
            ))}
          </div>
          <small>
            Pilihan disimpan di browser ini. Animasi mengikuti pengaturan gerak
            perangkat.
          </small>
        </div>
      </Modal>
    </>
  );
}
