export const metadata = {
  title: "Next.js — Posts do WordPress",
  description: "Frontend Next.js consumindo a REST API do WordPress com @wordpress/api-fetch",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-br">
      <body
        style={{
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          maxWidth: 760,
          margin: "0 auto",
          padding: "2rem 1.25rem",
          lineHeight: 1.6,
        }}
      >
        {children}
      </body>
    </html>
  );
}
