export const metadata = { title: 'Scaled Stack deploy demo' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#0b0f14', color: '#e6edf3', margin: 0, padding: 32 }}>{children}</body>
    </html>
  );
}
