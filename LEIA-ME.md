# Editor de CV bilingue (EN/PT) — PDF via Chromium

Versão **1.3.0**.

Espelho curto do [README.md](README.md) (inglês é o documento principal).

## O que é

Editor HTML em um arquivo, com troca EN | PT, edição/preview, e export PDF estável via Playwright Chromium (`page.pdf`). html2canvas/html2pdf **não** é o motor principal.

O site agora é **Next.js (App Router)**. Sem sessão válida o visitante só vê `/login`; o editor não é público. Exceção: `GET /api/cv?lang=pt|en` é JSON público de leitura (schema no [README](README.md)). Ele lê `public.cv_data` no Supabase e, se a linha ou o ambiente faltarem, usa o `DEFAULT_CV` do HTML. **Publish EN + PT** publica com `POST /api/cv` (cookie de sessão). O `localStorage` continua rascunho.

## Dados de pesquisa

O cabeçalho aceita o ORCID. Em **Research & publications**, informe o DOI, o título, a referência e as descrições em inglês e português. A prévia e os PDFs exibem os links. Os campos de tecnologia em **Landing page** alimentam a lista de tecnologias do portfólio. O resumo, as categorias de habilidades e os idiomas também são públicos depois da publicação. O portfólio mantém seu próprio catálogo de projetos.

## Auth

Defina `AUTH_USER`, `AUTH_PASS` e `AUTH_SECRET` no ambiente (Vercel dashboard ou `.env.local`). Não commitar valores. Cookie HttpOnly, ~8h. Export PDF Playwright continua **local**.

## Uso rápido

1. `npm install`, crie `.env.local` com as três variáveis de auth, `npm run dev`.
2. Abra `http://localhost:3000`, entre, e use o editor em `public/editor/cv_editor_caio_bilingual.html`.
3. Toolbar: **EN** / **PT**, **Edit** / **Preview**, **Publish EN + PT** (publica os dois idiomas).
4. PDF preferido (local):

```bat
cd editor
Exportar_CV_PDF.bat
```

Ou `python export_cv_pdf.py en pt`. O script lê o HTML em `public/editor/`. Saídas em `%USERPROFILE%\Downloads\`.

## Amostras

PDFs de referência em [`samples/`](samples/). Regenere após editar o HTML.

## Conteúdo

Não inventar métricas/texto do CV na documentação — o conteúdo fica no HTML.
