# Orbital Loom X: the maths behind the motion

This document explains how the wallpaper computes what you see. Distances and times are
compressed artistically so everything fits in one frame. The geometry and the relationships
between the parts are real.

---

## 1. The Sun's galactic orbit

The galactic centre (Sagittarius A\*) is the origin, and the galactic disc is the `xz` plane.
The Sun's position at galactic angle θ is

```
S(θ) = ( R_G cos θ ,  A sin(K θ) ,  R_G sin θ )
```

| symbol | meaning | value used |
|---|---|---|
| `R_G` | Sun's distance from the centre | 600 world units (~26,000 ly in reality) |
| `A` | amplitude of the up-and-down oscillation through the disc | `waveAmplitude` option (default 40) |
| `K` | number of oscillations per lap (must be an integer so the path closes) | `waveCount` option (default 4) |

θ advances at `ω = v / R_G`, where `v` is the `sunVelocity` option. In reality, one lap
(a *galactic year*) takes about 230 million years at ~230 km/s.

## 2. The tilted planetary plane

The planets orbit in the ecliptic, which is tilted **≈ 60.2°** to the galactic plane. At angle θ the
engine builds an orthonormal basis that travels with the Sun:

```
r̂(θ)  = ( cos θ, 0, sin θ )                          radial (away from the centre)
t̂(θ)  = (−sin θ, 0, cos θ )                          direction of motion
ê₂(θ) = sin T · ŷ − cos T · t̂          with T = 60.2°
n̂     = r̂ × ê₂                                       ecliptic normal
```

## 3. The helix of each planet

A planet with orbital radius `R` and angular speed `w = 2π / P` (`P` is the period) sits at

```
X(age) = S(θ − ω·age) + R · ( cos φ(age) · r̂(θ − ω·age) + sin φ(age) · ê₂(θ − ω·age) )
φ(age) = φ₀ − w · age
```

`age` is how far back in time a trail point is. Because the Sun moves while the planet circles it,
`X(age)` traces a **helix** instead of a closed ellipse. Fast inner planets give tight coils; slow outer
planets give long, open ones.

Periods come from Kepler's third law (`P² ∝ R³`). The *Artistic* model compresses them as
`P^0.65` so Neptune still moves visibly. The *Real Kepler ratios* model uses `P` unchanged.

### Drawn on the GPU, not stored

The trails are not lists of past positions. Each trail is a set of instanced segments. The vertex
shader (`VS_TRAIL` in `shaders.js`) evaluates `X(age)` for both ends of its segment, projects them,
and expands them into a screen-space ribbon. Any trail length or speed therefore stays perfectly smooth.
θ and the planet phases are wrapped modulo 2π on the CPU, so precision never degrades over time.

A trail starts at the body's centre. Where the path runs toward the camera, that start would show as
a bright dot on the planet's face, so the shader fades each trail out within about one body radius of
its head (`uClear`).

## 4. Moons

Each planet's axis points where the real one does. The published direction of its north pole (IAU, right ascension and declination)
is turned into ecliptic axes and then into `r̂, ê₂, n̂`, with `r̂` at ecliptic longitude 86.8°. The planets start at their places of
today, so the seasons and the opening of Saturn's rings are today's too. The rings of Saturn stand about 69° to the plane of the
galaxy and those of Uranus about 76° (67° and 78° here, since the engine rounds the galaxy's tilt). `tools/test_physics.mjs` checks
the axes against each planet's known tilt and against the dates of real equinoxes.

Each moon orbits its parent in the parent's equatorial plane, the way the planet turns, so
Uranus's moons circle almost at right angles to its orbit. Earth's Moon is the exception and uses the ecliptic. Moon
periods are compressed as `(days / 365.25)^0.3`, so Io visibly outruns Callisto without strobing.
Sizes are real ratios to the parent, with a small minimum so they stay visible.

## 5. Ray-marched black hole

For each pixel the black hole shader (`FS_BH`) integrates a light ray in the Schwarzschild field,
using the standard photon-orbit acceleration in units where the Schwarzschild radius is `r_s`:

```
d²x/dλ² = −1.5 · h² · x / |x|⁵        h = |x × v|  (conserved angular momentum)
```

The ray is stepped adaptively (small steps near the hole). It stops when it falls inside `r_s`
(black), crosses the accretion disc between `3 r_s` and `11.5 r_s`, or escapes. On the disc, colour
and brightness depend on radius (temperature) and on **Doppler beaming**: the side moving toward the
camera is brighter and bluer. Rays that pass close to the hole bend around it. That is why the far side
of the disc appears arched over and under the shadow, and why a thin **photon ring** circles it.

## 6. Spacetime fabric

The grid is an *embedding diagram*: an illustration in which depth stands for gravitational
potential. It is not a literal picture of curved space. Each mass `mᵢ` at `pᵢ` digs a softened well:

```
depth(q) = Σᵢ mᵢ / √( |q − pᵢ|² + εᵢ² )  −  depth(edge)
```

`εᵢ` (softening) keeps the bottom of each well finite. In the Kilonova and Cosmic Symphony stories,
a travelling wave is added to show gravitational radiation:

```
+ a · sin( k·|q − c| − ω t + 2·angle(q − c) )
```

Its amplitude grows as the two neutron stars spiral in. This is the "chirp" that LIGO hears.

## 7. Kilonova inspiral

The separation of the two neutron stars shrinks as `a(t) = a₀ (1 − t/T)^¼`. This is the leading-order
result for a circular binary that loses energy to gravitational waves. The orbital angular speed
follows Kepler, `ω ∝ a^(−3/2)`, so the stars speed up dramatically just before they merge.

## 8. Three-body problem

Three point masses are integrated with semi-implicit (symplectic) Euler steps, using 8 sub-steps per
frame and softened gravity `F = G m₁ m₂ r / (r² + ε²)^{3/2}`. The total momentum is set to zero at the
start so the system stays centred. Each run starts from slightly randomised positions, and the
motion is chaotic, so no two runs look the same.

## 9. Rendering pipeline

1. **HDR scene** in a 16-bit float buffer:
   - procedural nebula sky and about 150k galaxy particles;
   - ray-traced planet impostors, which write their own depth;
   - rings, trails and glows.
2. **Bloom**: a bright-pass threshold, then a dual-filter down/up blur chain. Any non-finite pixel is
   discarded first, so a driver glitch cannot spread across the frame.
3. **Composite**: AgX tone mapping, vignette, film grain and slight chromatic aberration.
4. **Dynamic resolution** (*Auto performance*): the render scale drops when frames run long and creeps
   back up when there is headroom, capped at 3840×2160.

Planet surfaces have a light build that compiles instantly and a detailed build (8-octave noise,
craters, relief lighting) that compiles in the background and swaps in when it is ready. Optional
photographic maps (Solar System Scope, CC BY 4.0) replace the procedural albedo.

## 10. Audio reactivity

Inside Lively Wallpaper, `livelyAudioListener(spectrum)` receives the system audio spectrum. The
engine averages the first 16 bands into a smoothed level `sim.audio` (0 to 1), which drives:

- trail brightness;
- the Sun's surface and the black hole's disc;
- the galaxy's glow;
- the pulsar's flashes;
- the gravitational-wave amplitude on the spacetime fabric.

Turn it off with the *Audio reactive* option.

## 11. The glare of the Sun

A star a few pixels wide has to be brilliant to read as a star. One that fills the view must not be, or it burns the picture and
tires the eyes. With `p` the radius of the disc in pixels, its emission is

```
e(p) = 0.98 + 1.4 / (1 + (p / 9)²)
```

multiplied by the *Sun glow* setting, so up close the granulation and the darker limb stay visible.

## 12. The colour of a sky

For a line of sight through the air of a planet, the light that reaches the eye is the sum over the path of

```
dL = e^(−τ_view) · [ β_gas p_R(θ) + β_dust p_D(θ) ] · e^(−τ_sun) ds
```

for red, green and blue, plus a small isotropic term for light scattered more than once. `p_R` is the Rayleigh phase function. For
dust, `p_D` has a narrow forward lobe whose width grows with wavelength (`θ₀ ∝ λ / size`): blue stays closest to the Sun. On Mars, where
fine dust does the scattering and also absorbs blue, this gives a dusty sky with a blue glow around the setting Sun. The Earth adds the
absorption of ozone, and Neptune that of methane, which removes red.

The sums run on the GPU into a 96 × 128 table every frame, and `physics.js` repeats them on the CPU to set the exposure. The dust sizes
and densities are typical values, chosen to match published descriptions, not a fit to one particular evening. Venus is set by hand:
light there is scattered so many times that a single pass says nothing.

## 13. The wobble of the Earth's axis

The celestial pole moves around the pole of the ecliptic at a nearly constant angle ε ≈ 23.4°, once in about 26,000 years. Star positions
are taken in ecliptic axes, carried along by their proper motions, and the pole is moved at the precession rate. The nearest bright star
to it at each date is the pole star of that age: Thuban at the time of the pyramids, Polaris now, Vega in some 12,000 years.

## 14. Orbits taken from measurements

Halley's Comet, the planets on today's date and the star S2 use their real orbital elements. The eccentric anomaly comes from Kepler's
equation `M = E − e sin E`, solved by Newton's method. The mass of Sagittarius A\* then follows from S2 alone:

```
M = a³ / P²        (a in astronomical units, P in years, M in Suns)
```

## 15. Sound

- **Maqam.** A step `d` of a maqam lies `s(d)` semitones above the tonic, and `f = tonic · 2^(s(d)/12)`. Rast is `0, 2, 3.5, 5, 7, 9, 10.5`:
  its third and seventh fall half way between piano keys, and are kept there. Hijaz is played with a slightly narrowed step, `1.1` to `3.9`.
- **Plucked strings.** The oud and the qanun follow Karplus and Strong (1983). A burst of noise runs round a delay of one period `T = rate / f`,
  through a two-point average that wears away the high notes first. The average delays by a fraction of a sample, and an all-pass filter
  makes up the rest of `T`, which keeps every note within 3 cents of its pitch (measured in `tools/test_sound.html`).
- **The Sun.** Its sound waves have the frequencies `ν ≈ 135.1 (n + l/2 + 1.45) − 1.5 l(l+1)` microhertz, strongest near 3,090. Thirty-seven
  of them are added up and played 42,000 times faster, which puts them near 130 Hz. As a star swells they fall as `M / (R² √T)`; the story
  uses that ratio to the power 0.3, so that the giant can still be heard.
- **A whistler.** Lightning sends out every frequency at once, and plasma delays the low ones: `t = D / √f` (Eckersley). `D` is 60 s·√Hz for the
  Earth here and 26,000 for Neptune, as Voyager 2 measured; Neptune's is lowered about ninefold in pitch and shortened to nine seconds.
- **Interstellar plasma.** It rings at `f = 8980 √n` Hz for `n` electrons per cubic centimetre: 0.055 to 0.11 gives 2.1 to 3.0 kHz, played as it is.
- **Gas round a black hole.** At speed `β` and angle `φ` its pitch is multiplied by `D = 1 / (γ (1 − β cos φ))` and it is louder as it comes toward us.
- **After a merger.** The heavy atoms just made decay at a rate falling as `t^(−1.3)`, heard as clicks.
- **What is ours.** Winds, storms and the voices of Saturn and Uranus follow the character of the recordings, not their data. Loudness is always a choice.
- **An orbit's note.** A planet of period `P` has the frequency `1/P`. It is raised by whole octaves until it can be heard, then moved to
  the nearest note of the scale. For TRAPPIST-1 nothing is moved: `f = 880 Hz · P_b / P`, and the notes agree because the periods are close to simple ratios.
- **An inspiral.** Two stars losing energy to gravitational waves sound as `f ∝ (T − t)^(−3/8)`, with the loudness growing as `f^(2/3)`.
- **A pulsar.** One click per turn. Above 60 turns a second the clicks merge into a note of that frequency.

---

© 2026 Y.A Al-Kmali · MIT License

## 16. Light Observatory

The calendar uses the same approximate JPL elements and J2000 ecliptic frame as the sky stories.
Each sample starts at 00:00 UTC. With time in seconds, positions in AU and k = AU_KM / C_KMS,
the outward light time solves

    out = k |planet(t + out) - earth(t)|

and the immediate answer solves

    back = k |earth(t + out + back) - planet(t + out)|

Each leg uses five fixed-point updates, converting seconds to days before adding to the Julian date.
The checks compare each path with the separation of its independently evaluated endpoints.
A small equation residual measures numerical convergence, not the accuracy of the ephemeris.
Earth uses the Earth–Moon barycentre approximation. UTC approximates dynamical time here.
The model ignores planetary radii, occultation, relativity and relay delays.
The plotted distance is the outward path. The annual extrema use daily samples, not a continuous search.
The six-second animation splits its duration in proportion to the two legs. The view projects
onto the ecliptic with uniform scale and enlarged markers, while timing uses all three coordinates.

## 17. Cinematic details

The belt is an illustrative population with deterministic seeds. Semimajor axes from 2.1 to
3.3 AU map into the compressed gap between Mars and Jupiter. Periods scale as a^1.5 before
the same optional time compression used for the planets. Two Newton corrections solve
Kepler's equation at small eccentricity. The particles are not catalogued asteroids.
Solar filaments and auroral ovals are procedural art, independent of space-weather observations.

## 18. Doppler lab

For a selected UTC midnight, differentiate three-dimensional Earth–planet separation
using samples ten minutes on either side. At the first epoch use a forward three-point
difference. Positive radial speed v means recession. The first-order, one-way shift
at a hypothetical carrier of 1 GHz is −10⁹ v/c in hertz. The annual graph uses these
unamplified daily shifts. This model omits light-time corrections, terrestrial rotation
and relativistic effects. It uses the same approximate heliocentric elements as the map.

For listening, compare 440 Hz with 440 × (1 − 1500 v/c) Hz. Both traces span 20 ms.
The coloured filaments decorate the central sinusoid. The separate light-time replay
uses sound cues at departure, relay and return, panned by projected position.

## 19. Interplanetary sky

At reception time t the observer is at O(t). Five fixed-point iterations at most
solve τ = |B(t − τ) − O(t)| / c for a moving planet. The Sun is the stationary
origin. Dates begin on 1800-01-02 so the emission epoch stays within the element
range. UTC approximates dynamical time. The Earth uses the Earth–Moon barycentre.

The normalized ray points from the observer to the emission position. Solar
elongation is its angle from the Sun. If L points from the planet towards the
Sun, the illuminated disc fraction is (1 − ray · L) / 2. The telescope uses a
separate narrow projection for this enlarged disc and the rings. The background
uses a wide projection with ecliptic north up. The inset can cover nearby objects.

Surface orientation uses fixed J2000 poles, a reference node at right ascension
α + 90° and the constant and linear prime meridian terms from the
[NAIF planetary constants kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc)
at emission. Textures, clouds and city lights are illustrative. Neither their
geographic registration nor historical weather is guaranteed. The clock shows
UTC to the minute.

At high playback rates the drawn spin is capped at 40° a second for comfort, since Jupiter would otherwise turn 29 times a second at
12 days a second. Positions, phase and readings keep the chosen rate, and the surface returns to its computed angle on pause.

The merged catalogue contains 46 stars with proper motion and observer parallax
and 62 additional fixed directions. Magnitudes are held constant. Fainter filler
stars and nebulae are decorative. No surface latitude, atmosphere of the observer,
local horizon, aberration, occultations or relativistic corrections are modelled.
Use the scene for exploration rather than pointing a telescope.
