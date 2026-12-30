# Make My Marriage design references

[Stitch project 11104371800523081508](https://stitch.google.com/projects/11104371800523081508) uses Editorial Wine & Ivory. The [manifest](manifest.json) records the project inventory, canvas dimensions in CSS pixels, retrieval time and the files saved in this checkout. Two Login frames appear only on the canvas. Use the listed frames for comparison. Only entries in `files` have local exports. The earlier design archive was absent when this index was rebuilt.

## Signup

| Frame | Canvas | Screenshot | Generated markup for inspection |
| --- | --- | --- | --- |
| Desktop | 1280 × 1024 | [PNG at 1×](authentication/signup/desktop.png) | [HTML](authentication/signup/desktop-reference.html) |
| Mobile | 390 × 884 | [PNG at 2×](authentication/signup/mobile.png) | [HTML](authentication/signup/mobile-reference.html) |

The screenshots are the visual baseline. The HTML retains the generated structure and utility classes. Scripts, remote resources, links and event handlers were removed for safe offline inspection. The exports do not run in the app. The [monogram](authentication/signup/monogram.svg) matches the homepage asset. Keep credentials and download URLs out of this directory.

The desktop frame uses a full-height [wedding portrait](authentication/signup/portrait.jpg) with a wine gradient and a bottom-left caption. Stitch's desktop screenshot shows the gradient without the underlying image. The HTML specifies the portrait. The app uses a local WebP copy at the original resolution. The desktop screenshot was converted from JPEG to PNG without resizing. Its original checksum is in the manifest.

The mobile frame remains a single column without the portrait. Use the homepage monogram in place of the missing logo, local Manrope and Instrument Serif, and the same single-person placeholder at both widths. Keep the password hint next to the label and show validation errors below the input.

PRD §9 and API §11 require a name, email and password. Successful signup starts a session immediately. The Sign In link opens `/login`. Show the next step as text until wedding creation is available.

## Login

| Frame | Canvas | Screenshot | Generated markup for inspection |
| --- | --- | --- | --- |
| Desktop | 1280 × 1024 | [JPEG at 1.5×](authentication/login/desktop.jpg) | [HTML](authentication/login/desktop-reference.html) |
| Mobile | 390 × 884 | [JPEG at 1.5×](authentication/login/mobile.jpg) | [HTML](authentication/login/mobile-reference.html) |

The listed Sign In frames use a sample celebration card on desktop and a single form on mobile. The app shares Signup’s monogram, local fonts, fields and motion. The sample card contains illustrative data. The form links back to `/signup` through “Start planning”.

The live form provides loading and error feedback in place of the design preview controls. The approved Login contract covers email and password. **Forgot password?** opens the recovery flow.

## Password recovery

The 2026-12-30 Stitch export includes five states at 1280 × 1024 and 390 × 884 CSS pixels. The screenshots are at 2×. Each state has sanitized markup in the same folder with the suffix `-reference.html`.

| State | Desktop | Mobile |
| --- | --- | --- |
| Forgot password | [PNG](authentication/forgot-password/desktop.png) | [PNG](authentication/forgot-password/mobile.png) |
| Check your inbox | [PNG](authentication/forgot-password/desktop-success.png) | [PNG](authentication/forgot-password/mobile-success.png) |
| Reset password | [PNG](authentication/reset-password/desktop.png) | [PNG](authentication/reset-password/mobile.png) |
| Password updated | [PNG](authentication/reset-password/desktop-success.png) | [PNG](authentication/reset-password/mobile-success.png) |
| Invalid or expired link | [PNG](authentication/reset-password/desktop-invalid.png) | [PNG](authentication/reset-password/mobile-invalid.png) |

The pages reuse the Signup portrait and working homepage monogram. The reset form follows Signup’s 15–128 character rule. The shared invalid-link layout distinguishes expiry from invalid or previously used links. The app omits mock support addresses and unverified security claims.
