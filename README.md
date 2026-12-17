# RVC!

Voice, chat and screen sharing for a group of friends. No server, no account, no subscription.

[![English](https://img.shields.io/badge/English-2b6cb0?style=for-the-badge)](README.md) [![Português](https://img.shields.io/badge/Portugu%C3%AAs-444?style=for-the-badge)](README.pt-BR.md)

[![Download for Windows](https://img.shields.io/badge/Download-RVC--Setup.exe-2ea44f?style=for-the-badge)](https://github.com/Fekaziroh/rvc-releases/releases/latest)
[![Version](https://img.shields.io/github/v/release/Fekaziroh/rvc-releases?include_prereleases&style=for-the-badge&label=version&color=444)](https://github.com/Fekaziroh/rvc-releases/releases)
[![Changelog](https://img.shields.io/badge/changelog-444?style=for-the-badge)](CHANGELOG.md)

> [!NOTE]
> RVC is an independent hobby project, not affiliated with Famatech (Radmin VPN), Tailscale or any other voice app. Group code, Tailscale and encrypted chat history arrive with version 1.3.

![RVC! home screen](docs/img/inicio-en.png)

## What it does

- **Voice rooms.** Anyone creates a server and its channels; friends join with one click.
- **Screen sharing with no quality cap.** 1080p, 1440p or native resolution, 30 to 90 fps, encoded on the graphics card. Audio of the whole PC or of a single window.
- **Play together.** Hand keyboard, mouse or a virtual controller to whoever is watching.
- **Chat.** Rooms and direct messages, with photos, video, audio, GIFs, stickers, polls and reactions.
- **Friends.** Usernames, friend requests, mutual friends and servers.
- **Looks.** Glass themes (Aero, Light, Dark, Color) and animated backgrounds.

Windows 10 and 11 only.

## A quick tour

### Servers and rooms

Each server has its own voice channels and the list of who is online. An empty channel is free: the first one to click hosts it, and the others join in one click. Click a person to see their profile, what they are playing and to message them.

![Server with rooms, chats and the online list](docs/img/servidor-en.png)

### Chat

Room chat and direct messages, also in groups. Messages go PC to PC; whoever was offline gets them when they come back.

![Group chat](docs/img/conversa-en.png)

### Screen sharing

Click share, pick the screen or window and choose **Quality** (1080p, 1440p, native) and **Frames per second** (30, 60, 90), with a live preview. The bitrate is set on its own: about 6 Mbps for 1080p60, less when the screen is still. If the connection or the PC can't keep up, the app keeps the frame rate and lowers the resolution.

Each viewer receives their own copy of the stream, so your upload needs roughly *bitrate × viewers*.

### Looks

Pick the theme, background and buttons in Settings, or right-click the background for the quick menu.

| Settings | Quick menu |
|---|---|
| ![Appearance settings](docs/img/aparencia-en.png) | ![Quick menu with themes and backgrounds](docs/img/temas-en.png) |

## How the network works

There is no RVC server. The apps find each other on a network the group already shares and talk directly, PC to PC:

- **Radmin VPN** or **Tailscale** (virtual LAN);
- **IPv6**, swapping a short code. Works even behind CGNAT, as long as both ISPs provide IPv6;
- **public IPv4**, same code, but it needs a real public IP (does not work behind CGNAT).

An optional **group code** encrypts the presence announcements: only people with the same code see and reach each other.

## Getting started

1. Everyone joins the same network: a Radmin VPN network or the same Tailscale account (or uses IPv6, see above).
2. Install RVC! and pick your name and username.
3. Friends on the network show up on their own. Create a server, share the invite and talk.

## Install

1. Download `rvc_<version>_x64-setup.exe` from [Releases](../../releases/latest).
2. Windows shows "Windows protected your PC" because the installer is not signed with a paid certificate: click **More info** and **Run anyway**.
3. Updates arrive on their own and are checked against the project's signing key before installing.

## Privacy and security

No account, no server of our own, no telemetry.

**What stays on your PC** (`%LOCALAPPDATA%\app.sala.voz`): profile, friends and servers; conversations, encrypted with your Windows account (DPAPI); received attachments; app logs, without IP addresses. Deleting the folder deletes everything.

**What goes straight to your friends:** voice, camera, streams and messages, PC to PC. Messages are signed with each person's key and direct messages are encrypted (AES-GCM, key agreed per pair). If someone's key changes, the app warns you and ignores the new key until you trust it.

**What goes to the internet:**

| When | Where | What |
|---|---|---|
| On start and every 6 h | GitHub | request for the latest version |
| Link in a message | the linked site | the page request, to build the preview (can be turned off) |
| Weather on the clock (optional) | Open-Meteo | the chosen city |
| GIFs (only with your own key) | Giphy | what you search for |
| Play in a room | YouTube / SoundCloud | the chosen video or song |
| IPv6 / public IP connection | Google STUN server | one request to learn your public address |

To report a security issue, see [SECURITY.md](SECURITY.md).

## Building

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Third-party components: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
