import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import { ColorSchemeScript, MantineProvider } from "@mantine/core";
import "./style.css";
import "./soft.css";
import "./finish.css";
import "./reports.css";
export const metadata = { title: "Catet! · Keuangan keluarga" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>
      <body>
        <MantineProvider
          defaultColorScheme="auto"
          theme={{
            fontFamily: "Jakarta, sans-serif",
            defaultRadius: "lg",
            primaryColor: "violet",
          }}
        >
          {children}
        </MantineProvider>
      </body>
    </html>
  );
}