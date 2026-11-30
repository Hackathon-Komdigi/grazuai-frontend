# Hero media configuration

The hero defaults to the requested YouTube video `ZMZ1NbLGl_E`. `VITE_HERO_YOUTUBE_VIDEO` can override it with another approved video ID or URL. The page shows YouTube's thumbnail first; the privacy-enhanced player is created only after the visitor presses Play. An invalid value shows a reserved video area.

The supplied images are stored in this folder and mapped in `src/config/hero-partners.ts`. Add more trusted logos there using `/hero-partners/filename.png` as `src` and the file's intrinsic `width` and `height`. Every logo sits in a 48px-high display area with its aspect ratio preserved. For source files with large transparent margins, `displayHeight` adjusts the image inside that area.

| Group      | Requested asset                               |
| ---------- | --------------------------------------------- |
| Powered by | KOMDIGI                                       |
| Powered by | Direktorat Jenderal Ekosistem Digital         |
| Powered by | AIKITA                                        |
| Trusted by | Qwen                                          |
| Trusted by | OpenAI                                        |
| Trusted by | Gemini                                        |
| Trusted by | Sahabat-AI                                    |
| Trusted by | Artificial Intelligence Talent Factory (AITF) |
| Trusted by | Digitalent                                    |
| Trusted by | Badan Siber dan Sandi Negara                  |

The original nine mappings follow the images supplied in chat; AIKITA was added afterward. The names identify the images; the visual showcase does not establish a separate partnership claim.
