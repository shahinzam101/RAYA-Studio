# Studio redesign

## Operator workflow

- **Live** has the private preview, primary takes and emergency clear. The selected preview and graphics on output have independent indicators. The more graphics group holds announcements and sponsor controls. Full-screen takes retain their confirmation.
- **Design** shares the preview canvas at 1920 × 1080. Select a module, cue or scene and drag its outlined element. Drag the lower-right handle or edit Scale to resize. Use X and Y, alignment presets, guide snapping and Reset for precise changes. Hold Alt while dragging to bypass snapping. The animation button replays the entrance locally. Sponsor preview rotates through the enabled playlist without sending live commands.
- **Setup** holds saved content, presets and studio themes. Dark Studio, Light Studio, Event and Countdown Atmosphere can be saved independently of individual scene themes. Save an edited scene in Setup or use Apply Layout in Design. If content edits are also pending, the Apply label explicitly includes both. A new take uses the applied geometry. An existing on-air element retains the geometry with which it was taken.

## Full-screen identity

Seven compositions share a bare, fixed-width Persian timer, warm ivory by default, and a complementary navy. Starting Soon and Break can run their own return clocks. Starting Soon has a warm horizon, Countdown centers a larger number against a measured glow, Intermission drifts through lavender and cool blue, and Technical Break uses a restrained steel-blue composition. Ending sits against a plum fold and Thank You returns to a warm field. An uploaded artwork can supply a still background. Two shallow SVG folds follow separate cubic curves for each mood above the moving light field. Starting Soon rises from the edges, Countdown draws a symmetric arc, and the pause scenes use cooler asymmetric contours. Ending directs light toward the right while Thank You brings it back to the center. Original artwork replaces the folds and motes when supplied. The headline, clock and caption enter separately. During a normal scene replacement the outgoing surface remains beneath the incoming fade. The operator can set the colors, choose the theme, turn particles off, constrain their density to eight, reduce or stop ambient motion, and set scene-specific typography and entrance/exit timing.

The original I2P mark and the supplied Urmia University image ship with the executable. The university file is byte-identical to the supplied JPEG. The larger festival mark shares an optical baseline with the smaller university mark. The Design view offers the scene's primary lockup and two upper-corner compositions, then lets the operator move, resize, fade and hide either mark independently. Light scenes blend the university image over ivory. Dark scenes retain a small light ground for the original dark-blue mark.

## Overlay motion

The three lower-third treatments use separate timing for the base and key, the directional mask, the name, the role, and the final accent. The editorial defaults bring the role in 98 ms after the name on a 700 ms entrance. The 600 ms exit starts with secondary copy, then retracts the plate and base. A live replacement can retire the outgoing nameplate briefly before the next name appears. Emergency clear removes both immediately. Entry and exit durations are adjustable in Setup. Reduced-motion mode uses a short fade.

Instagram, Telegram, Website and LinkedIn use separate colors with their bundled vector marks. There is a dedicated Telegram take and preview once an operator supplies the address. The selected-platform overlay can still stack or rotate entries. QR preserves an opaque white quiet zone and uses a quieter caption surround. The preview stage adds a slow violet and blue light wash, which pauses when the full-screen output covers the monitor.

## Assets and rendering

- Vazirmatn remains the locally bundled variable typeface for Persian and mixed-direction text. Wider line heights, weight hierarchy and fixed slots for the full-screen Persian numerals provide readability and stable digit changes.
- Bootstrap Icons 1.11.3 supplies the Instagram, Telegram, LinkedIn, website and custom-link SVGs. Only the five chosen vectors and their MIT notice ship. [Bootstrap Icons and license](https://github.com/twbs/icons/tree/v1.11.3)
- The built-in ImageGen tool created [the preview stage](../../app/web/assets/preview-stage.webp). It is encoded as a 19 KB WebP and loads only in the preview. The exact generation prompt follows.

> Use case: photorealistic-natural. Generate a single widescreen 16:9 photorealistic simulated live broadcast stage backdrop for a miniature preview monitor in a Persian university technology festival broadcast graphics app. Unoccupied intimate modern auditorium photographed from the rear through shallow depth of field, matte midnight charcoal set, silhouettes of low rows of empty seats at very bottom, quiet architectural arc framing a central dark blank LED set, three delicate warm amber overhead spotlights with light atmospheric studio haze. Understated contemporary editorial art direction, near-black graphite with warm plum shadows and amber highlights. Low contrast and subdued light along the lower and right edges so white broadcast overlay text will read well. Full bleed, believable camera photo, modern but no futuristic neon. No people, text, letters, logos, graphics, interface, or watermark.

Layered Web Animations handle cue reveals and exits. Full-screen lighting uses a small number of CSS transforms. The renderer removes inactive scene layers and pauses ambient effects when OBS hides the Browser Source. Normal live idle state has no animation loop. The editor uses frame callbacks only for input-driven updates and pointer measurement. Reduced-motion mode retains timing and simplifies presentation. New visual fields are optional when reading the original version-1 JSON. The existing loopback endpoints, command acknowledgement, scheduler and portable asset storage remain in use. [OBS Browser Source events](https://github.com/obsproject/obs-browser#available-events)


## Workshop motion poster and logo artwork

- The Prompt 2 Product preset adapts `E:/i2p/کارگاه ها/پوستر کارگاه 23 آذر .png`. Title, subtitle, credits, date and time follow that poster. The offline portrait `web/assets/behrad-ghasemi.jpg` is the supplied `E:/i2p/کارگاه ها/بهراد قاسمی.jpg`. The QR leads directly to the workshop stream listed on the poster.
- The promo uses a top-right optical pair, a portrait on the left, right-aligned session copy and a footer with time, location, link and QR. The supplied photo provides the orange anchor. Ivory and navy use the existing light folds with a promo-specific curve. Logos, title, portrait and session details animate in separate stages.
- `E:/i2p/متن I2P.jpg` provided the original wordmark. Its trimmed, transparent display asset is `web/assets/i2p-wordmark.png`. The original bird combines with it as the shared default for scene and standalone use. The official university mark gets an alpha display asset and a light ground when the scene is dark. The source JPEG stays bundled unchanged.
- Design supports the studio default or a scene override. Default spacing controls the optical pair and the corner presets use the same gap. Independent scene positions can override the pair. Scale, opacity and show/hide remain independent. Existing custom uploaded I2P marks can still be selected.



### Webinar presets

The two webinar presets use the supplied 25 and 26 Azar posters. The bundled transparent portraits are exports from the matching Kashef PSD and Zenouzi PNG already prepared alongside the poster assets. The setting labeled نوع برنامه switches the heading label between webinar and workshop. The founder title is omitted from Zenouzi's preset. Both event marks use the shared scene controls.


## Announcements

The subtitle bar and crawl share a restrained lead-in panel. The highlight card and short popup use the same type rhythm with a stacked identity label. Match a light, dark or branded surface to the program. URL, handle and time fragments use bidi isolation inside Persian copy.

The university overlay uses the cutout asset without a rectangle, including on dark stages. Live standalone marks take their own positions above the full-screen scene. Their matching in-scene marks are suppressed until the separate cues leave.

