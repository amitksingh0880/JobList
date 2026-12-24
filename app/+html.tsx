import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * Web document shell with clean metadata, SEO, and theme background.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Sarkari Naukri — Indian Government Jobs, Results & Admit Cards</title>
        <meta
          name="description"
          content="Browse Indian government job notifications, SSC, UPSC, Railway, Banking, Police, Teaching, Defence, and State PSC vacancies, results, admit cards, and official PDFs."
        />
        <meta name="theme-color" content="#F8F4FF" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                background-color: #F8F4FF;
                color: #171717;
                height: 100%;
                margin: 0;
                padding: 0;
                -webkit-font-smoothing: antialiased;
              }
              ::selection {
                background-color: #FFE9A8;
                color: #171717;
              }
              *:focus-visible {
                outline: 2px solid #171717;
                outline-offset: 2px;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
