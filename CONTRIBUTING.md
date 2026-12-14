# Contributing

Ideas and bug reports are welcome in [Issues](../../issues). For security issues, see [SECURITY.md](SECURITY.md).

Texts in the app are short and plain, in Portuguese and English (`src/idioma.js`).

## Building

Needs Node.js, Rust (rustup) and the Visual Studio Build Tools with C++. WebView2 ships with Windows 10/11.

```
npm install
npx tauri build --debug --no-bundle     # test build at src-tauri\target\debug\sala.exe
```

Two copies on the same PC, with separate profiles: `sala.exe --perfil a` and `sala.exe --perfil b`.
With `SALA_DEPURAR=9301` a test copy accepts inspection on that local port (`ferramentas\inspecionar.mjs`).

## Layout

| Path | What is there |
|---|---|
| `src/index.html`, `src/style.css` | Interface structure and look (themes, glass, animations) |
| `src/*.js` | Interface logic, loaded in the order of `index.html`: `ui.js`, `nucleo.js`, `rede.js`, `interface.js`, `conversa.js`, `config.js`, ..., `app.js` last |
| `src/idioma.js` | English translations |
| `src-tauri/src/main.rs` | Rust side: networks, discovery (UDP 47800), signaling (TCP 47801+), profile, updates |
| `src-tauri/src/captura.rs` | Screen capture (Windows Graphics Capture) and H.264 on the GPU (Media Foundation) |
| `src-tauri/src/transmissao.rs`, `live_udp.rs` | Sending the stream to viewers |
| `src-tauri/src/som.rs` | PC audio (process loopback): everything except the app, or only the shared window |
| `src-tauri/src/controle.rs` | Play together: keyboard, mouse and virtual controller |
| `ferramentas/` | Test helpers: inspect a test copy, screenshots, CPU use, clipped shadows |

## Releases

Releases are built, signed and published by the maintainer. Installed apps only accept updates signed with the project key.
