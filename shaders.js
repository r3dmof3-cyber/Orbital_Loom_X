/* Orbital Loom X — GLSL ES 3.00 shader library */
'use strict';
(function () {
const H = `#version 300 es
precision highp float;
precision highp int;
#define PI 3.14159265359
#define TAU 6.28318530718
`;

const NOISE = `
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z);
}
#ifndef FBM_OCT
#define FBM_OCT 5
#endif
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < FBM_OCT; i++){ s += a*vnoise(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a*vnoise(p); p = p*2.07 + vec3(4.1, 1.3, 7.7); a *= 0.5; } return s; }
`;

// ── generator noise (bakes only): gradient noise is smoother and less blocky than value noise ──
const GEN = `
vec3 ghash(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123); }
float gnoise(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(dot(ghash(i), f), dot(ghash(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(ghash(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(ghash(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(ghash(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(ghash(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(ghash(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(ghash(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}
const mat3 GROT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float gfbm(vec3 p, int oct){ float a = 0.5, s = 0.0; for (int i = 0; i < 10; i++){ if (i >= oct) break; s += a * gnoise(p); p = GROT * p * 2.02 + 0.13; a *= 0.5; } return s; }
float gaus(float x, float s){ return exp(-0.5 * x * x / (s * s)); }
// planet-local direction of a map texel: u = longitude, v = latitude, z is the spin axis (the same mapping the planet shader reads)
vec3 sph(vec2 uv){ float lon = (uv.x - 0.5) * TAU, lat = (uv.y - 0.5) * PI; return vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)); }
`;

// ── weather: a cloud map baked once per world (r = low and mid cloud, g = high cirrus) ──
// Storm model adapted from worldsmith (github.com/ovidiuvio/worldsmith, MIT, (c) Ovidiu Vio): spiral rain bands
// th + 3.2 ln r around a dense core with an eye for tropical cyclones, comma-shaped fronts for mid-latitude lows.
const FS_CLOUDGEN = H + GEN + `
out vec4 o;
uniform vec2 uSize; uniform float uSeed, uCover; uniform int uCycN; uniform vec4 uCyc[12]; uniform vec4 uCycB[12];
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 p = sph(uv); float latD = degrees(asin(p.z));
  vec3 s = p + uSeed;
  vec3 q = p + 0.07 * vec3(gfbm(s * 3.0, 5), gfbm(s * 3.0 + 11.0, 5), gfbm(s * 3.0 + 23.0, 5));
  vec3 aniso = vec3(q.xy, q.z * 5.0);                          // zonal winds stretch everything along the parallels
  float big = gfbm(q * 2.4 + uSeed, 6), streak = gfbm(aniso * 4.6 + uSeed + 7.0, 7), fine = gfbm(vec3(q.xy, q.z * 2.0) * 24.0 + uSeed + 3.0, 6);
  float zone = 0.26 * gaus(latD, 7.0) - 0.30 * gaus(abs(latD) - 24.0, 8.0) + 0.20 * gaus(abs(latD) - 52.0, 12.0) + 0.12 * smoothstep(62.0, 80.0, abs(latD));
  float cover = big * 0.7 + streak * 0.95 + zone + (uCover - 0.5) * 0.8;
  float low = smoothstep(0.02, 0.30, cover + fine * 0.32) * (0.65 + 0.6 * smoothstep(-0.3, 0.35, fine));
  float cir = gfbm(vec3(q.xy * 5.0, q.z * 32.0) + uSeed + 40.0, 6);
  float high = smoothstep(0.12, 0.5, cir + 0.2 * streak) * 0.6 * (0.3 + 0.7 * gaus(abs(latD) - 40.0, 20.0));
  for (int i = 0; i < 12; i++) {
    if (i >= uCycN) break;
    vec4 a = uCyc[i], b = uCycB[i];
    float r = acos(clamp(dot(p, a.xyz), -1.0, 1.0)) / a.w;
    if (r > 2.4) continue;
    vec3 e = normalize(cross(abs(a.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), a.xyz)), nn = cross(a.xyz, e);
    vec2 m = vec2(dot(p - a.xyz, e), dot(p - a.xyz, nn)) / a.w;
    float th = atan(m.y, m.x) * b.x;
    vec3 so = vec3(cos(th), sin(th), 0.0) * 0.25;               // periodic in the angle: no seam
    float n1 = gfbm(q * 26.0 + float(i) * 3.1 + uSeed, 5), n2 = gfbm(p * 17.0 + so + float(i) * 5.7, 4);
    float rw = r * (1.0 + n2 * 0.35), ph = th + log(max(r, 0.02)) * 3.2;
    if (b.w > 0.5) {                                             // tropical cyclone
      float eyeR = b.y, eye = smoothstep(eyeR * 0.65, eyeR * 1.35, r + n1 * 0.035);
      float cdo = 1.0 - smoothstep(0.32, 0.62, rw + n1 * 0.18);
      float arms = pow(clamp(0.5 + 0.5 * cos(2.0 * ph + n2 * 4.0), 0.0, 1.0), 2.0) + 0.6 * pow(clamp(0.5 + 0.5 * cos(5.0 * ph + n1 * 6.0), 0.0, 1.0), 3.0);
      float bands = clamp(arms, 0.0, 1.0) * smoothstep(0.32, 0.55, rw) * (1.0 - smoothstep(0.75, 1.45, rw));
      float dens = clamp(max(cdo * (0.88 + n1 * 0.6), bands * (0.85 + n1 * 1.5)), 0.0, 1.0) * eye * b.z;
      low = max(low * (1.0 - gaus(r - 1.55, 0.35) * 0.65 * b.z), dens);
      high = max(high, cdo * 0.3 * b.z * eye);
    } else {                                                     // mid-latitude low: one comma-shaped band and a dry slot
      float arm = pow(clamp(0.5 + 0.5 * cos(ph + n2 * 3.0), 0.0, 1.0), 3.0);
      float body = arm * smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(1.0, 2.2, rw)) + (1.0 - smoothstep(0.0, 0.32, rw)) * 0.7;
      float dens = clamp(body * (0.8 + n1 * 1.3), 0.0, 1.0) * b.z;
      float dry = (1.0 - arm) * smoothstep(0.2, 0.5, r) * (1.0 - smoothstep(1.2, 2.0, r)) * 0.6 * b.z;
      low = max(low * (1.0 - dry), dens);
    }
  }
  o = vec4(clamp(low, 0.0, 1.0), clamp(high, 0.0, 1.0), 0.0, 1.0);
}`;

// ── worlds: albedo (rgb, written to an sRGB target) and height (a: 0.5 = sea level) baked once per generated planet ──
const FS_WORLDGEN = H + GEN + `
out vec4 o;
uniform vec2 uSize; uniform float uSeed, uSea, uTemp, uWet, uBands; uniform int uKind; uniform vec3 uColA, uColB, uColC;
float craterField(vec3 p, float sc){
  p = p * sc; vec3 i = floor(p), f = fract(p); float h = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z)), o3 = fract(sin(vec3(dot(i + g, vec3(12.9, 78.2, 37.7)), dot(i + g, vec3(39.3, 11.1, 83.4)), dot(i + g, vec3(73.1, 52.3, 9.7)))) * 43758.5);
    float rad = (0.12 + 0.3 * o3.x * o3.x) * step(0.35, o3.y); if (rad <= 0.0) continue;
    float d = length(g + o3 - f) / rad;
    h += (smoothstep(0.75, 1.0, d) * (1.0 - smoothstep(1.0, 1.5, d)) * 0.5 - (1.0 - smoothstep(0.0, 0.95, d)) * 0.7) * rad;
  }
  return h;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 p = sph(uv); float lat = asin(p.z), latD = degrees(lat);
  vec3 s = p + uSeed;
  if (uKind == 1) {                                              // gas giant: zonal belts, eddies and a great storm
    vec3 w = p + 0.05 * vec3(gfbm(s * 6.0, 5), gfbm(s * 6.0 + 4.0, 5), 0.0);
    float la = w.z + 0.035 * gfbm(vec3(w.xy * 8.0, w.z * 2.0) + uSeed, 6);
    float t = gfbm(vec3(w.xy * 3.0, w.z) + uSeed + 9.0, 5);
    float b1 = sin(la * uBands + t * 3.0), b2 = sin(la * uBands * 2.7 + t * 7.0);
    vec3 c = mix(uColB, uColA, smoothstep(-0.7, 0.7, b1));
    c = mix(c, uColC, 0.25 + 0.25 * b2);
    c *= 0.82 + 0.36 * (0.5 + 0.5 * gfbm(vec3(w.xy * 9.0, w.z * 40.0) + uSeed + 2.0, 7));
    vec3 sc = sph(vec2(fract(uSeed * 0.137), 0.32 + 0.1 * fract(uSeed * 0.71)));
    float r = acos(clamp(dot(p, sc), -1.0, 1.0)) / 0.12;
    vec3 e = normalize(cross(vec3(0.0, 0.0, 1.0), sc)), nn = cross(sc, e);
    vec2 m = vec2(dot(p - sc, e), dot(p - sc, nn)) / 0.12; m.x *= 0.6;
    float rr = length(m), sw = 0.5 + 0.5 * sin(atan(m.y, m.x) * 2.0 + rr * 14.0);
    c = mix(c, mix(uColC * 1.1, uColB * 0.7, sw), (1.0 - smoothstep(0.6, 1.0, rr)) * 0.85);
    o = vec4(c, 1.0); return;
  }
  vec3 w = p + 0.35 * vec3(gfbm(s * 1.3, 5), gfbm(s * 1.3 + 5.2, 5), gfbm(s * 1.3 + 9.7, 5));
  float cont = gfbm(w * 1.6 + uSeed, 7);
  float ridge = 1.0 - abs(gfbm(w * 4.0 + uSeed + 13.0, 6) * 1.6); ridge *= ridge;
  float detail = gfbm(p * 30.0 + uSeed, 6);
  float h = cont + 0.22 * ridge * smoothstep(-0.05, 0.25, cont - uSea) + 0.05 * detail;
  if (uKind == 3) {                                              // airless rock: maria and craters
    float cr = craterField(p, 7.0) + 0.6 * craterField(p, 17.0) + 0.35 * craterField(p, 41.0);
    float mare = smoothstep(0.05, 0.25, gfbm(w * 1.2 + uSeed + 30.0, 5));
    vec3 c = mix(uColA, uColA * 0.55, mare) * (0.85 + 0.3 * (0.5 + 0.5 * detail));
    c *= 1.0 + cr * 1.2;
    o = vec4(c, clamp(0.55 + cr * 0.6 + h * 0.3, 0.0, 1.0)); return;
  }
  if (uKind == 2) {                                              // lava world: dark crust, glowing seas and cracks
    float cr = 1.0 - abs(gfbm(w * 6.0 + uSeed + 50.0, 6) * 2.0);
    float lava = max(smoothstep(uSea + 0.02, uSea - 0.04, h), smoothstep(0.86, 0.97, cr) * 0.8);
    vec3 c = mix(vec3(0.05, 0.045, 0.04), vec3(0.11, 0.08, 0.07), 0.5 + 0.5 * detail) * mix(vec3(1.0), uColA, 0.4);
    o = vec4(c, 0.5 - 0.5 * lava); return;                       // alpha below 0.5 = molten
  }
  float T = cos(lat) * 1.25 - 0.35 + uTemp - max(h - uSea, 0.0) * 2.4 + 0.08 * gfbm(p * 5.0 + uSeed + 31.0, 4);
  float M = 0.50 * gaus(latD, 12.0) - 0.45 * gaus(abs(latD) - 25.0, 9.0) + 0.25 * gaus(abs(latD) - 52.0, 14.0)
          + 0.5 * gfbm(p * 3.0 + uSeed + 41.0, 5) + uWet;
  vec3 rain = vec3(0.025, 0.075, 0.018), temp = vec3(0.045, 0.095, 0.03), boreal = vec3(0.035, 0.06, 0.035);
  vec3 grass = vec3(0.15, 0.16, 0.055), sav = vec3(0.30, 0.24, 0.10), des = vec3(0.56, 0.41, 0.23), tund = vec3(0.22, 0.21, 0.17);
  vec3 rock = vec3(0.21, 0.18, 0.15), snow = vec3(0.86, 0.89, 0.93);
  vec3 veg = mix(boreal, temp, smoothstep(0.1, 0.5, T)); veg = mix(veg, rain, smoothstep(0.55, 0.9, T) * smoothstep(0.2, 0.6, M));
  veg *= uColA;                                                   // alien plant colours
  vec3 arid = mix(tund, des, smoothstep(0.15, 0.6, T)); arid = mix(arid, sav, smoothstep(-0.15, 0.2, M) * smoothstep(0.35, 0.8, T));
  vec3 land = mix(arid, grass * uColA, smoothstep(-0.25, 0.05, M)); land = mix(land, veg, smoothstep(0.0, 0.35, M));
  land = mix(land, rock, smoothstep(0.17, 0.30, h - uSea));
  land = mix(land, snow, smoothstep(-0.02, -0.25, T));
  land *= 0.8 + 0.4 * (0.5 + 0.5 * detail);
  float d = uSea - h;
  vec3 sea = mix(vec3(0.02, 0.16, 0.19), vec3(0.008, 0.05, 0.14), smoothstep(0.0, 0.05, d));
  sea = mix(sea, vec3(0.004, 0.018, 0.07), smoothstep(0.05, 0.3, d)) * uColB;
  sea = mix(sea, vec3(0.5, 0.46, 0.36), smoothstep(-0.004, 0.0, d) * (1.0 - smoothstep(0.0, 0.006, d)));   // beaches
  bool water = d > 0.0;
  vec3 c = water ? sea : land;
  float a = clamp(0.5 + (h - uSea) * 1.4, 0.0, 1.0);
  if (water && T < -0.12) { c = mix(c, vec3(0.80, 0.85, 0.90), smoothstep(-0.12, -0.3, T)); a = max(a, smoothstep(-0.12, -0.2, T) * 0.51); }
  o = vec4(c, a);
}`;

// ── fullscreen triangle ──
const VS_FULL = H + `
out vec2 vUv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;

// ── nebula equirect generator (run once) ──
const FS_NEBGEN = H + NOISE + `
// The deep sky, baked once into two equirectangular HDR layers (tile by tile, so no frame stalls):
//  0: nebulae and distant galaxies, painted on the tangent plane of each object and composited far to near
//     (dust dims what is behind it, then adds its own light: L = L * T + E, the rule worldsmith's sky uses)
//  1: the unresolved Milky Way band of our own galaxy (rgb) and its dust transmittance (a), kept apart so the
//     engine can fade it out when the camera leaves the disc
//  the engine builds it once per layer (NEB_PART 0 or 1), each with a single output: ANGLE's Direct3D path prepares
//  only the first output of a program ahead of time, and a two-output painter was built again at its first draw
#ifndef NEB_PART
#define NEB_PART 0
#endif
#if NEB_PART == 0
layout(location=0) out vec4 oSky;
#else
layout(location=0) out vec4 oBand;
#endif
uniform vec2 uSize; uniform vec4 uNebD[7]; uniform vec4 uNebP[7]; uniform vec4 uNebC[7]; uniform vec4 uGalD[4]; uniform vec4 uGalP[4];
uniform vec3 uCore;
uniform int uGalN, uNebN;   // 4 and 7: counts from the engine, so the Direct3D compiler keeps the loops instead of unrolling them
vec3 dirOf(vec2 uv){ float phi = (uv.x - 0.5) * TAU, th = uv.y * PI; return vec3(sin(th) * cos(phi), cos(th), sin(th) * sin(phi)); }
vec2 tang(vec3 d, vec3 c){
  vec3 t1 = normalize(cross(abs(c.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), c)), t2 = cross(c, t1);
  return vec2(dot(d, t1), dot(d, t2)) / max(dot(d, c), 0.05);
}
float f2(vec2 p, float s){ return fbm(vec3(p, s)); }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 d = dirOf(uv);
#if NEB_PART == 0
  vec3 L = vec3(0.00035, 0.0004, 0.0007);                         // the dark floor of deep space
  // distant galaxies: small spirals and ellipticals, inclined, with a dust lane
  for (int i = 0; i < uGalN; i++) {
    vec3 c = uGalD[i].xyz;
    if (dot(d, c) < cos(uGalD[i].w * 3.0)) continue;
    vec2 q = rot(tang(d, c) / uGalD[i].w, uGalP[i].x); q.y /= uGalP[i].y;
    float r = length(q), ang = atan(q.y, q.x);
    float arms = 0.5 + 0.5 * cos(2.0 * (ang - log(r + 0.04) * 2.4));
    float disk = exp(-r * 3.4) * mix(1.0, 0.35 + 0.9 * arms * smoothstep(0.05, 0.35, r), uGalP[i].w);
    float core = exp(-r * r * 90.0) * 0.8;
    vec3 col = mix(vec3(1.0, 0.8, 0.58), vec3(0.62, 0.76, 1.0), smoothstep(0.08, 0.6, r) * uGalP[i].w);
    float lane = exp(-pow(q.y * 7.0, 2.0)) * smoothstep(0.08, 0.3, r) * (1.0 - uGalP[i].y) * uGalP[i].w;
    L = L * (1.0 - 0.6 * lane) + col * (disk + core) * uGalP[i].z * (1.0 - 0.65 * lane);
  }
  // faint wisps of gas and dust over the whole sky
  // reflection dust: grey-blue smoke lit by the galaxy, with darker lanes through it
  vec3 dw = d + 0.25 * vec3(fbm(d * 2.0 + 3.0), fbm(d * 2.0 + 9.0), fbm(d * 2.0 + 15.0));
  float wv = fbm(dw * 2.4 + 30.0), wd = fbm(dw * 7.0 + 12.0), wl = fbm(dw * 3.6 + 50.0);
  float smoke = pow(smoothstep(0.46, 0.86, wv), 1.6) * (0.55 + 0.9 * wd) * (1.0 - 0.6 * smoothstep(0.55, 0.75, wl));
  L += mix(vec3(0.020, 0.021, 0.025), vec3(0.016, 0.019, 0.027), fbm(d * 1.3)) * smoke * 0.55;
  // nebulae: glowing sheets and threads of ionised gas in emission-line colours, dust silhouettes in front
  for (int i = 0; i < uNebN; i++) {
    vec3 c = uNebD[i].xyz; float sz = uNebD[i].w;
    if (dot(d, c) < cos(sz * 2.4)) continue;
    float sd = uNebP[i].x;
    vec2 q = rot(tang(d, c) / sz, uNebP[i].y);
    q.y *= 1.0 + 0.8 * uNebC[i].w;                                               // some are long clouds, some round
    // large, slow distortions give each cloud an irregular outline with lobes and bays
    vec2 qw = q + 1.1 * (vec2(f2(q * 0.8, sd), f2(q * 0.8 + 7.3, sd + 1.0)) - 0.5);
    float lobes = smoothstep(0.30, 0.70, f2(qw * 1.3, sd + 3.0));
    float env = smoothstep(1.15, 0.05, length(qw)) * (0.25 + 0.75 * lobes);
    if (env <= 0.002) continue;
    vec2 w = qw * 1.4 + 0.5 * vec2(f2(qw * 2.0, sd + 4.0), f2(qw * 2.0 + 4.1, sd + 2.0));
    float gas = f2(w * 1.7, sd + 7.0);
    float body = smoothstep(0.38, 0.75, gas) * env;                              // smooth glowing gas
    float ridge = pow(1.0 - abs(f2(w * 3.2 + 3.0, sd + 9.0) * 2.0 - 1.0), 6.0);  // soft threads along the shock fronts
    float fil = ridge * smoothstep(0.30, 0.6, gas) * env;
    float r = length(qw);
    float m = f2(w * 1.1, sd + 11.0);
    vec3 em = mix(uNebC[i].rgb, mix(vec3(0.10, 0.70, 0.82), vec3(1.0, 0.60, 0.22), uNebP[i].w), smoothstep(0.38, 0.70, m) * uNebP[i].z);
    vec3 E = em * (body * 0.75 + fil * 0.9 + env * env * 0.12);
    E += vec3(0.75, 0.86, 1.0) * exp(-r * r * 40.0) * 0.45 * env;                // the young cluster that lights it
    float dust = smoothstep(0.52, 0.76, f2(w * 2.2 + 20.0, sd + 13.0)) * smoothstep(1.0, 0.2, r);
    vec3 T = exp(-dust * vec3(1.4, 1.8, 2.3));
    E += em * 0.5 * dust * (1.0 - dust) * env;                                   // dust rims lit by the cluster
    L = L * T + E * 0.12;
  }
  oSky = vec4(L, 1.0);
#else
  // the Milky Way: a warm bulge toward the centre, star clouds along the band, a dark lane down its middle
  float lat = d.y, kc = max(dot(d, uCore), 0.0);
  float bw = 0.13 + 0.05 * fbm(d * 2.2 + 3.0);
  float band = exp(-pow(lat / bw, 2.0));
  float clouds = fbm(d * 6.5) * 0.55 + fbm(d * 17.0 + 4.0) * 0.45;
  vec3 bandE = mix(vec3(0.55, 0.64, 0.9), vec3(1.0, 0.8, 0.55), pow(kc, 3.0)) * band * (0.25 + 1.1 * clouds * clouds) * (0.3 + 1.7 * pow(kc, 5.0));
  bandE += vec3(1.0, 0.78, 0.5) * exp(-pow(acos(min(dot(d, uCore), 1.0)) / 0.22, 2.0)) * 1.3;
  float lane = exp(-pow((lat + 0.025 * (fbm(d * 4.0) - 0.5)) / 0.034, 2.0)) * smoothstep(0.25, 0.65, fbm(d * 7.0 + 3.0) + 0.28);
  vec3 Tb = exp(-lane * vec3(2.2, 2.8, 3.6));
  oBand = vec4(bandE * 0.05 * Tb, dot(Tb, vec3(1.0 / 3.0)));
#endif
}`;

const FS_SKY = H + `
in vec2 vUv; out vec4 o;
uniform sampler2D uNeb, uBandT; uniform vec3 uFwd, uRight, uUp; uniform vec2 uTan; uniform float uGain, uBand;
void main(){
  vec2 n = vUv * 2.0 - 1.0;
  vec3 d = normalize(uFwd + n.x * uTan.x * uRight + n.y * uTan.y * uUp);
  vec2 uv = vec2(atan(d.z, d.x) / TAU + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI);
  // derivatives that do not jump at the seam of the map (otherwise the mip level shows a line there)
  vec2 u2 = vec2(fract(uv.x + 0.5), uv.y), dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(u2), dy2 = dFdy(u2);
  if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) { dx.x = dx2.x; dy.x = dy2.x; }
  vec3 s = textureGrad(uNeb, uv, dx, dy).rgb;
  vec4 bnd = textureGrad(uBandT, uv, dx, dy);
  o = vec4((s * mix(1.0, bnd.a, uBand) + bnd.rgb * uBand) * uGain, 1.0);
}`;

// ── background star sphere: a population drawn from a luminosity function. Point spread and spikes follow
//    worldsmith's sky-stars (github.com/ovidiuvio/worldsmith, MIT): Gaussian core, Moffat wings, spikes only on the few
//    brightest, the long wavelengths reaching a little farther ──
const VS_SKYSTARS = H + `
layout(location=0) in vec3 aDir; layout(location=1) in vec3 aCol; layout(location=2) in vec3 aPar;
uniform mat4 uView, uProj; uniform float uTime, uScale, uGain;
out vec3 vCol; out float vF; out float vSize; out float vHero;
void main(){
  vec3 v = mat3(uView) * aDir;
  gl_Position = uProj * vec4(v * 100.0, 1.0);
  gl_Position.z = gl_Position.w * 0.99999;
  float F = aPar.x;
  float tw = 0.96 + 0.04 * sin(uTime * (0.4 + aPar.y * 1.6) + aPar.y * 60.0);   // space hardly twinkles
  float spike = aPar.z > 0.5 ? (5.0 + 3.6 * sqrt(F)) * 2.2 : 0.0;
  float sz = aPar.z > 0.5 ? spike * 2.0 * uScale : max(5.0 * uScale, 4.0);
  gl_PointSize = sz;
  vCol = aCol * tw * uGain; vF = F; vSize = sz; vHero = aPar.z;
}`;
const FS_POINT = H + `
in vec3 vCol; in float vF; in float vSize; in float vHero; out vec4 o;
uniform float uScale;
void main(){
  vec2 dp = (gl_PointCoord * 2.0 - 1.0) * vSize * 0.5;           // pixels from the star
  float k = uScale, sg = 0.62 * k, r2 = dot(dp, dp), R = vSize * 0.5;
  float x = 1.0 + r2 / (2.2 * k * 2.2 * k);
  float t = clamp(1.0 - r2 / (R * R), 0.0, 1.0);
  vec3 c = vCol * vF * (exp(-0.5 * r2 / (sg * sg)) + 0.04 / (x * sqrt(x))) * t * t;
  if (vHero > 0.5) {
    float L = R;
    vec3 lam = vec3(1.06, 1.0, 0.94), acc = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 u = i == 0 ? vec2(0.7071, 0.7071) : vec2(-0.7071, 0.7071);
      float xx = abs(dot(dp, u)), yy = dot(dp, vec2(-u.y, u.x));
      vec3 xs = vec3(xx) / lam;
      vec3 prof = pow(1.0 + xs / (2.5 * k), vec3(-1.25)) * (1.0 - smoothstep(0.45 * L, L, xs));
      float w = sg * (0.85 + 0.012 * xx / k);
      acc += prof * exp(-0.5 * yy * yy / (w * w));
    }
    c += vCol * acc * 0.075 * vF;
  }
  o = vec4(c, 0.0);
}`;

// ── galaxy particles ──
const VS_GALAXY = H + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aCol; layout(location=2) in vec4 aPar;
uniform mat4 uVP; uniform float uRot, uFocal, uTime, uGain, uMaxStar, uPx, uClear;
out vec3 vCol; out float vA; flat out float vKind;
void main(){
  float c = cos(uRot), s = sin(uRot);
  vec3 p = vec3(c*aPos.x - s*aPos.z, aPos.y, s*aPos.x + c*aPos.z);
  vec4 clip = uVP * vec4(p, 1.0);
  gl_Position = clip;
  float w = max(clip.w, 0.001);
  float size = aPar.x * uFocal / w;
  float a = aPar.y * uGain;
  vKind = aPar.w;
  a *= mix(1.0, 0.08 + 0.92 * smoothstep(30.0, 230.0, length(p)), uClear);
  if (aPar.w < 0.5) {
    float tw = 0.78 + 0.22 * sin(uTime * (0.7 + aPar.z * 3.0) + aPar.z * 50.0);
    float mn = 1.6 * uPx;
    if (size < mn) a *= mix(1.0, (size*size)/(mn*mn), 0.82);
    a *= tw;
    a *= smoothstep(0.5, 4.0, w);
    size = clamp(size, mn, uMaxStar * uPx);
  } else {
    a *= smoothstep(25.0, 220.0, w) * mix(1.0, 0.5, uClear);   // from inside the disc hundreds of clouds line up: kept low, so the band stays a backdrop
    if (size > 340.0 * uPx) a *= (340.0 * uPx) / size;
    size = clamp(size, 2.0, 340.0 * uPx);
  }
  gl_PointSize = size;
  vCol = aCol; vA = a;
}`;
const FS_GALAXY = H + `
in vec3 vCol; in float vA; flat in float vKind; out vec4 o;
void main(){ vec2 d = gl_PointCoord*2.0-1.0; float r2 = dot(d,d); if (r2 > 1.0) discard;
  float f;
  if (vKind < 0.5) f = exp(-r2 * 7.0) + 0.10 * exp(-r2 * 2.0);
  else f = exp(-r2 * 3.2) * (1.0 - r2);
  o = vec4(vCol * f * vA, clamp(f * vA, 0.0, 1.0)); }`;

// ── black hole (fullscreen ray-march with gravitational bending) ──
const FS_BH = H + NOISE + `
in vec2 vUv; out vec4 o;
uniform vec3 uCam, uFwd, uRight, uUp; uniform vec2 uTan;
uniform float uRs, uTime, uDiskIn, uDiskOut, uDepth, uBoost, uBound;
void main(){
  vec2 n = vUv * 2.0 - 1.0;
  vec3 rd = normalize(uFwd + n.x * uTan.x * uRight + n.y * uTan.y * uUp);
  vec3 ro = uCam / uRs;
  float B = uBound;
  float b = dot(ro, rd); float c = dot(ro, ro) - B*B; float disc = b*b - c;
  if (disc < 0.0) discard;
  float t0 = -b - sqrt(disc);
  if (-b + sqrt(disc) < 0.0) discard;
  vec3 p = ro + rd * max(t0, 0.0);
  vec3 v = rd;
  vec3 hv = cross(p, v); float h2 = dot(hv, hv);
  vec3 col = vec3(0.0); float a = 0.0; float minR = 1e5;
  for (int i = 0; i < 160; i++) {
    float r = length(p);
    minR = min(minR, r);
    if (r < 1.0) { a = 1.0; break; }
    if (r > B + 0.01 && dot(p, v) > 0.0) break;
    float dt = clamp(0.085 * r, 0.025, 1.2);
    vec3 acc = -1.5 * h2 * p / pow(r, 5.0);
    v += acc * dt;
    vec3 pn = p + v * dt;
    if (p.y * pn.y < 0.0) {
      float f = p.y / (p.y - pn.y);
      vec3 x = mix(p, pn, f);
      float rr = length(x.xz);
      if (rr > uDiskIn && rr < uDiskOut) {
        float ang = atan(x.z, x.x);
        float om = 1.6 / pow(rr, 1.5);
        float ta = ang + uTime * om;
        float swirl = fbm3(vec3(cos(ta)*rr*0.9, sin(ta)*rr*0.9, rr*2.4));
        float rings = 0.6 + 0.4 * sin(rr * 9.0 + swirl * 6.0);
        float x01 = (rr - uDiskIn) / (uDiskOut - uDiskIn);
        float temp = pow(uDiskIn / rr, 0.9) * pow(max(1.0 - sqrt(uDiskIn / rr) * 0.97, 0.0), 0.3);
        vec3 hot = vec3(1.0, 0.92, 0.80), warm = vec3(1.0, 0.55, 0.18), cool = vec3(0.55, 0.12, 0.04);
        vec3 dc = mix(hot, warm, smoothstep(0.0, 0.35, x01));
        dc = mix(dc, cool, smoothstep(0.35, 1.0, x01));
        vec3 vel = normalize(vec3(-x.z, 0.0, x.x)) * sqrt(0.5 / rr);
        float dop = 1.0 / max(0.2, 1.0 - dot(vel, -normalize(v)) * 1.4);
        float I = temp * (0.45 + 0.75 * swirl) * rings * pow(dop, 2.6) * 1.25 * uBoost;
        float edge = smoothstep(0.0, 0.06, x01) * smoothstep(1.0, 0.7, x01);
        float da = clamp(edge * (0.55 + 0.45 * swirl) * 0.9, 0.0, 1.0);
        col += (1.0 - a) * dc * I * da;
        a += (1.0 - a) * da * 0.85;
        if (a > 0.985) break;
      }
    }
    p = pn;
  }
  float ring = exp(-pow((minR - 1.55) * 5.0, 2.0));
  col += (1.0 - a) * vec3(1.0, 0.78, 0.5) * ring * 0.7 * uBoost;
  col += (1.0 - a) * vec3(1.0, 0.6, 0.3) * exp(-minR * 0.6) * 0.08;
  o = vec4(col, a);
  gl_FragDepth = a > 0.5 ? uDepth : 1.0;
}`;

// ── billboard (planet / sun / corona) ──
const VS_BILL = H + `
uniform mat4 uView, uProj; uniform vec3 uCenter; uniform float uQuad;
out vec3 vPos; out vec2 vQ;
void main(){
  vec2 c = vec2((gl_VertexID == 1 || gl_VertexID == 3) ? 1.0 : -1.0, (gl_VertexID >= 2) ? 1.0 : -1.0);
  vec3 cv = (uView * vec4(uCenter, 1.0)).xyz;
  vec3 p = cv + vec3(c * uQuad, 0.0);
  vPos = p; vQ = c;
  gl_Position = uProj * vec4(p, 1.0);
}`;

const FS_BODY = H + NOISE + `
in vec3 vPos; out vec4 o;
uniform mat4 uView, uProj; uniform vec3 uCenterV; uniform float uR, uFocal, uSpin, uTime, uEmis, uAudio;
uniform mat3 uBasis; uniform int uStyle; uniform vec3 uColor, uSunV, uRingN; uniform vec2 uRingR;
uniform vec3 uLightTint, uGlow; uniform float uRingSeed, uNight;   // star colour (0 = white), thermal glow of hot giants, generated rings (0 = none), city lights
// one program per body type (BT set by the engine): a single shader with every surface compiled far too slowly on Direct3D
#ifdef BT
#define uType BT
#else
uniform int uType;
#endif

// ring optical depth by radius in planet radii, from the measured profiles (Saturn: C, B, Cassini division, A with the
// Encke and Keeler gaps, F; Uranus: rings 6, 5, 4, alpha, beta, eta, gamma, delta and epsilon)
float rband(float r, float a, float b){ return smoothstep(a - 0.002, a + 0.002, r) * (1.0 - smoothstep(b - 0.002, b + 0.002, r)); }
float rnoise(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 91.7) * 4375.85), fract(sin((i + 1.0) * 91.7) * 4375.85), f); }
// a generated ring system, all from one seed (radii in planet radii, inside the Roche limit for ice, ~2.44):
// a faint inner sheet, a dense main ring, gaps cleared by resonances with moons, sometimes a narrow shepherded ringlet
float genRing(float r, float s){
  float r0 = 1.22 + 0.22 * fract(s * 3.17), r1 = 1.95 + 0.42 * fract(s * 7.31);
  float x = (r - r0) / (r1 - r0), t = 0.0;
  if (x > -0.02 && x < 1.02) {
    // like Saturn's C, B and A rings: a faint dusty sheet, a dense bright band, then a thinner outer ring
    float split = 0.58 + 0.08 * fract(s * 2.71), dense = smoothstep(0.12, 0.30, x) * (1.0 - smoothstep(split - 0.03, split + 0.02, x));
    t = 0.06 + 0.16 * smoothstep(0.0, 0.14, x) + (0.75 + 1.05 * fract(s * 5.93)) * dense
      + (0.28 + 0.25 * fract(s * 8.17)) * smoothstep(split + 0.02, split + 0.07, x) * (1.0 - smoothstep(0.95, 1.0, x));
    t *= smoothstep(-0.02, 0.02, x) * (1.0 - smoothstep(0.97, 1.02, x));
    t *= 0.55 + 0.45 * rnoise(r * (26.0 + 18.0 * fract(s * 2.3)) + s * 11.0);         // broad ringlets
    t *= 0.74 + 0.52 * rnoise(r * (170.0 + 90.0 * fract(s * 9.1)) + s * 31.0);        // fine ringlets
    for (int i = 0; i < 3; i++) {                                                     // gaps opened by resonances with moons
      float fi = float(i), gp = 0.30 + 0.62 * fract(s * (2.37 + fi * 1.37)), gw = 0.004 + 0.022 * fract(s * (4.13 + fi * 0.71));
      t *= 1.0 - 0.94 * (1.0 - smoothstep(gw * 0.5, gw, abs(x - gp)));
    }
  }
  t += 0.6 * exp(-pow((r - r1 - 0.09 - 0.05 * fract(s * 6.1)) / 0.004, 2.0)) * step(0.45, fract(s * 11.3));
  return t;
}
float ringTau(float r){
  if (uType == 9) return genRing(r, uRingSeed);
  if (uType == 5) {
    float t = 0.0;
    t += (0.05 + 0.07 * smoothstep(1.40, 1.50, r) + 0.18 * pow(rnoise(r * 70.0), 6.0)) * rband(r, 1.239, 1.527) * (1.0 - 0.8 * rband(r, 1.290, 1.294)) * (1.0 - 0.8 * rband(r, 1.448, 1.454));
    t += mix(0.9, 2.8, smoothstep(1.53, 1.68, r)) * (0.7 + 0.6 * rnoise(r * 240.0)) * rband(r, 1.527, 1.951);
    t += 0.09 * rband(r, 1.962, 2.031) * (0.6 + 0.8 * rnoise(r * 400.0));
    t += 0.55 * rband(r, 2.031, 2.269) * (1.0 - rband(r, 2.2105, 2.2165)) * (1.0 - rband(r, 2.2635, 2.2655)) * (0.8 + 0.4 * rnoise(r * 300.0)) * (1.0 + 0.35 * smoothstep(2.2, 2.26, r));
    t += 0.5 * exp(-pow((r - 2.326) / 0.0015, 2.0));
    return t * (0.85 + 0.3 * rnoise(r * 1300.0));
  }
  float t = 0.0;
  t += 0.35 * (exp(-pow((r - 1.637) / 0.0025, 2.0)) + exp(-pow((r - 1.652) / 0.0025, 2.0)) + exp(-pow((r - 1.666) / 0.0025, 2.0)));
  t += 0.45 * (exp(-pow((r - 1.750) / 0.003, 2.0)) + exp(-pow((r - 1.787) / 0.003, 2.0))) + 0.25 * exp(-pow((r - 1.846) / 0.0025, 2.0));
  t += 0.45 * (exp(-pow((r - 1.863) / 0.0025, 2.0)) + exp(-pow((r - 1.890) / 0.003, 2.0))) + 1.1 * exp(-pow((r - 2.001) / 0.007, 2.0));
  return t;
}

uniform float uLod, uUseMap; uniform sampler2D uMap, uMap2; uniform vec3 uMoonTint;
// ── atmosphere: single scattering through a thin exponential shell (after Bruneton / Hillaire, as used by worldsmith,
//    reduced to a few samples and an analytic optical depth toward the star so it stays cheap enough for a wallpaper)
// uAtm: x = thickness (planet radii), y = scale height (share of the thickness), z = strength, w = aerosol phase g
// uAtmBeta / uAtmMie: optical depth straight up from the ground (molecules / aerosols), per colour
uniform vec4 uAtm; uniform vec3 uAtmBeta, uAtmMie;
uniform sampler2D uClouds; uniform float uCloudAmt, uCloudRot; uniform int uWorldKind;   // baked weather; kind of a generated world
#ifdef LITE
#define ATM_STEPS 4
#else
#define ATM_STEPS 7
#endif
float atmShadow(vec3 p, vec3 L) {             // the planet's own shadow on its air, soft at the edge
  float b = dot(p, L);
  if (b >= 0.0) return 1.0;
  return smoothstep(0.93, 1.03, sqrt(max(dot(p, p) - b * b, 0.0)));
}
// ro, rd: ray in planet radii around the centre; [t0, t1] the stretch inside the air; Lin: light scattered toward the eye
// (for unit sun irradiance), Tv: what is left of the light from behind
void atmMarch(vec3 ro, vec3 rd, float t0, float t1, vec3 L, out vec3 Lin, out vec3 Tv) {
  float Hs = max(uAtm.x * uAtm.y, 1e-4);
  vec3 kExt = (uAtmBeta * 0.35 + uAtmMie * 1.1) / Hs;     // extinction per unit density per radius (Earth-like depths; the glow keeps its tuned strength)
  float ch0 = sqrt(PI * 0.5 / Hs);                        // optical depth factor of a ray grazing the ground
  float mu = dot(rd, L), g = uAtm.w;
  float phR = 0.0596831 * (1.0 + mu * mu);
  float phM = 0.0795775 * (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * mu, 1e-4), 1.5);
  float dt = (t1 - t0) / float(ATM_STEPS);
  float od = 0.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < ATM_STEPS; i++) {
    vec3 p = ro + rd * (t0 + (float(i) + 0.5) * dt);
    float r = length(p), rho = exp(-max(r - 1.0, 0.0) / Hs);
    float muS = dot(p, L) / r;
    float odS = rho * Hs / (max(muS, 0.0) + 1.0 / ch0);   // Chapman-style estimate toward the star
    od += rho * dt;
    acc += rho * dt * exp(-kExt * (od + odS)) * atmShadow(p, L);
  }
  Lin = acc * (uAtmBeta * phR + uAtmMie * phM) / Hs * uAtm.z;
  Tv = exp(-kExt * od);
}
// sunlight left after crossing the air down to the ground (reddens toward the terminator)
vec3 atmGroundSun(float ndl) {
  float Hs = max(uAtm.x * uAtm.y, 1e-4), ch0 = sqrt(PI * 0.5 / Hs);
  // the limb colours are tuned for looks; the light reaching the ground uses Earth-like vertical depths (~0.2 blue, ~0.05 red)
  return exp(-(uAtmBeta * 0.35 + uAtmMie * 0.8) / (max(ndl, 0.0) + 1.0 / ch0));
}
// equirectangular lookup; uv and its seam-free derivatives are computed once in main(), outside any branch
vec2 gUV, gDx, gDy;
vec3 mapAt(sampler2D t, vec3 p){ return textureGrad(t, gUV, gDx, gDy).rgb; }
// LITE builds compile in a fraction of a second and are shown first; the full build replaces them when the driver has finished it
#ifdef LITE
float fbmH(vec3 p){ return fbm3(p); }
#else
float fbmH(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 8; i++){ s += a*vnoise(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
#endif
vec3 hash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// crater field: bowl (negative) with a raised rim (positive)
#ifdef LITE
float craters(vec3 p, float sc){ return 0.0; }
#else
float craters(vec3 p, float sc){
  p = p * sc - 0.5; vec3 i = floor(p), f = fract(p); float h = 0.0;   // 8 nearest cells are enough: crater radius < half a cell
  for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o3 = hash33(i + g);
    float rad = (0.16 + 0.30 * o3.x * o3.z) * step(0.42, o3.y) + 1e-4;
    float d = length(g + o3 - f) / rad;
    h += (smoothstep(0.72, 1.0, d) * (1.0 - smoothstep(1.0, 1.4, d)) * 0.55 - (1.0 - smoothstep(0.0, 0.92, d)) * 0.8) * rad;
  }
  return h;
}
#endif
float heightOf(vec3 p){
  return uType == 0 ? craters(p, 5.0) * 1.3 + craters(p, 13.0) * 0.9 : craters(p, 9.0) * 0.6;
}

vec3 surface(vec3 p, float lat, out float spec, out vec3 night, out vec3 atm, out float atmK){
  spec = 0.0; night = vec3(0.0); atm = vec3(0.0); atmK = 0.0;
  if (uType == 9) return uColor;                           // generated worlds come from their baked map
  float fine = fbmH(p * 38.0) - 0.5;                       // sub-pixel when far away, crisp in close-ups
  if (uType == 0) {
    float n = fbm(p * 4.0); float cr = fbm(p * 14.0);
    vec3 c = mix(vec3(0.30,0.29,0.28), vec3(0.60,0.57,0.53), n);
    c *= 0.78 + 0.44 * smoothstep(0.35, 0.75, cr);
    float ch = craters(p, 5.0) + craters(p, 13.0) * 0.6;
    c *= 1.0 + ch * 1.1;
    c += vec3(0.16) * smoothstep(0.80, 0.95, fbm(p * 2.3 + 7.0)) * (0.6 + 0.8 * fbm(p * 30.0));   // bright ray systems
    c *= 1.0 + fine * 0.35 * uLod;
    return c;
  } else if (uType == 1) {
    vec3 w = p + 0.30 * vec3(fbm(p * 2.2 + uTime * 0.012), fbm(p * 2.2 + 5.0), fbm(p * 2.2 + 9.0)) - 0.15;
    float n = fbmH(vec3(w.x * 1.6, w.y * 1.6, w.z * 5.5) + vec3(uTime * 0.02, 0.0, 0.0));
    float n2 = fbm(vec3(w.xy * 3.0, w.z * 14.0));
    atm = vec3(1.0, 0.82, 0.55); atmK = 0.8;
    vec3 c = mix(vec3(0.66,0.47,0.24), vec3(0.90,0.80,0.60), smoothstep(0.25, 0.75, n));
    c *= 0.86 + 0.26 * n2;
    return c;
  } else if (uType == 2) {
    float h = fbm(p * 1.9 + 3.0) + 0.25 * fbm(p * 7.0) + 0.05 * fbm(p * 19.0) + 0.02 * fine * uLod;
    float land = smoothstep(0.665, 0.685, h);
    float ice = smoothstep(0.80, 0.86, abs(lat) + 0.05 * fbm(p*6.0));
    vec3 oc = mix(vec3(0.005,0.035,0.14), vec3(0.02,0.17,0.36), smoothstep(0.4, 0.665, h));
    oc += vec3(0.0, 0.10, 0.10) * smoothstep(0.63, 0.665, h);                 // shallow shelves
    float veg = fbm(p * 5.0 + 9.0), dry = smoothstep(0.42, 0.14, abs(abs(lat) - 0.36)) * smoothstep(0.35, 0.6, fbm(p * 3.0 + 4.0));
    vec3 lc = mix(vec3(0.07,0.20,0.05), vec3(0.24,0.30,0.10), smoothstep(0.35, 0.65, veg));
    lc = mix(lc, vec3(0.62,0.48,0.28), dry);
    lc = mix(lc, vec3(0.42,0.36,0.30), smoothstep(0.76, 0.86, h));             // mountains
    lc = mix(lc, vec3(0.95), smoothstep(0.86, 0.92, h));                       // snow caps
    lc *= 0.85 + 0.5 * fbm(p * 26.0);
    vec3 c = mix(oc, lc, land);
    c = mix(c, vec3(0.92,0.95,1.0), ice);
    vec3 cp = p + 0.06 * vec3(fbm(p * 5.0 + 2.0), fbm(p * 5.0 + 6.0), 0.0);
    float cl = smoothstep(0.50, 0.76, fbm(cp * 3.2 + vec3(uTime * 0.012, 0.0, uTime*0.006)) + 0.10 * fine);
    cl *= 0.75 + 0.5 * fbm(cp * 14.0 + uTime * 0.01);
    c = mix(c, vec3(1.0), clamp(cl, 0.0, 1.0) * 0.92);
    spec = (1.0 - land) * (1.0 - cl) * (1.0 - ice);
    night = vec3(1.0, 0.66, 0.32) * land * (1.0 - cl) * (1.0 - ice) * smoothstep(0.55, 0.75, fbm(p * 3.0 + 9.0)) * pow(smoothstep(0.62, 0.86, vnoise(p * 70.0) * (0.6 + 0.8 * fbm(p * 11.0))), 2.0) * 0.9;   // cities cluster in populated regions
    atm = vec3(0.30, 0.58, 1.0); atmK = 1.5;
    return c;
  } else if (uType == 3) {
    float n = fbm(p * 3.0 + 1.0); float m = fbm(p * 9.0);
    vec3 c = mix(vec3(0.42,0.15,0.06), vec3(0.82,0.42,0.20), n);
    c = mix(c, vec3(0.26,0.13,0.09), smoothstep(0.55, 0.72, fbm(p * 2.1 + 12.0)) * 0.65);   // dark basalt plains
    c *= 0.78 + 0.34 * m;
    c *= 1.0 + craters(p, 9.0) * 0.9;
    c *= 1.0 + fine * 0.4 * uLod;
    c = mix(c, vec3(0.95,0.92,0.9), smoothstep(0.86, 0.91, abs(lat) + 0.05 * fbm(p * 8.0)));
    atm = vec3(1.0, 0.55, 0.35); atmK = 0.4;
    return c;
  } else if (uType == 4 || uType == 5) {
    vec3 w = p + 0.05 * vec3(fbm(p * 6.0 + uTime * 0.01), fbm(p * 6.0 + 3.0), 0.0);
    float turb = fbm(w * vec3(3.0, 3.0, 1.0) * 2.0 + vec3(uTime * 0.01, 0.0, 0.0));
    float la = w.z + 0.035 * (fbmH(w * vec3(9.0, 9.0, 2.0)) - 0.5);
    float bands = sin(la * (uType == 4 ? 21.0 : 15.0) + turb * 3.2);
    vec3 a = uType == 4 ? vec3(0.90,0.83,0.70) : vec3(0.92,0.84,0.62);
    vec3 b = uType == 4 ? vec3(0.56,0.34,0.20) : vec3(0.76,0.62,0.40);
    vec3 c = mix(b, a, smoothstep(-0.7, 0.7, bands));
    c = mix(c, uType == 4 ? vec3(0.80,0.62,0.48) : vec3(0.88,0.78,0.56), 0.35 * sin(la * 47.0 + turb * 9.0) + 0.0);
    c *= 0.84 + 0.32 * fbmH(w * vec3(7.0, 7.0, 26.0) + vec3(uTime * 0.015, 0.0, 0.0));
    c *= 1.0 + 0.07 * sin(la * 150.0 + turb * 16.0) * uLod;
    if (uType == 4) {
      vec2 sp = vec2(atan(p.y, p.x), lat);
      vec2 dd = vec2(mod(sp.x - 1.0 + PI, TAU) - PI, (sp.y + 0.36) * 2.4);
      float r2 = dot(dd, dd), grs = exp(-r2 * 28.0);
      float swirl = 0.5 + 0.5 * sin(atan(dd.y, dd.x) * 2.0 + sqrt(r2) * 46.0 - uTime * 0.2);
      c = mix(c, mix(vec3(0.72,0.28,0.15), vec3(0.88,0.48,0.30), swirl), grs * 0.92);
      c = mix(c, vec3(0.95,0.90,0.80), exp(-pow((sqrt(r2) - 0.27) * 22.0, 2.0)) * 0.35);
    }
    atm = c; atmK = 0.4;
    return c;
  } else if (uType == 6) {
    float bands = sin(lat * 10.0 + fbm(p*3.0) * 1.5);
    atm = vec3(0.6, 0.95, 1.0); atmK = 0.8;
    vec3 c = mix(vec3(0.50,0.80,0.85), vec3(0.66,0.90,0.94), 0.5 + 0.5 * bands);
    c *= 0.94 + 0.12 * fbmH(p * vec3(4.0, 4.0, 18.0));
    return c;
  } else {
    float bands = sin(lat * 13.0 + fbm(p * 3.0 + uTime*0.01) * 2.5);
    vec3 c = mix(vec3(0.10,0.21,0.66), vec3(0.24,0.42,0.92), 0.5 + 0.5 * bands);
    c *= 0.88 + 0.24 * fbmH(p * vec3(5.0, 5.0, 20.0));
    vec2 dd = vec2(mod(atan(p.y, p.x) + 2.0 + PI, TAU) - PI, (lat + 0.3) * 3.0);
    c = mix(c, vec3(0.05,0.1,0.35), exp(-dot(dd,dd) * 30.0) * 0.8);
    c = mix(c, vec3(0.9,0.95,1.0), smoothstep(0.70, 0.84, fbmH(p * vec3(6.0, 6.0, 2.0) * 1.5 + vec3(uTime * 0.01, 0.0, 0.0))) * 0.6);
    atm = vec3(0.35, 0.55, 1.0); atmK = 0.9;
    return c;
  }
}

void main(){
  vec3 rd = normalize(vPos);
  vec3 c = uCenterV;
  float b = dot(rd, c);
  if (b <= 0.0) discard;
  float c2 = dot(c, c) - b*b;
  float R2 = uR * uR;
  float pw = b / uFocal;
  float edge = uR - sqrt(max(c2, 0.0));
  float aEdge = clamp(edge / pw + 0.5, 0.0, 1.0);
  bool airy = uAtm.x > 0.0 && uStyle == 0;
  vec3 lt = dot(uLightTint, vec3(1.0)) > 0.0 ? uLightTint : vec3(1.0);   // colour of the star's light
  float Rt = uR * (1.0 + uAtm.x);
  if (aEdge <= 0.0 && (!airy || c2 >= Rt * Rt)) discard;
  vec3 hit, N;
  if (c2 >= R2) { N = normalize(rd * b - c); hit = c + N * uR; }
  else { float t = b - sqrt(R2 - c2); hit = rd * t; N = (hit - c) / uR; }
  vec4 clip = uProj * vec4(hit, 1.0);
  // pixels that see only the air write the far plane, so they never hide what lies behind them
  gl_FragDepth = aEdge > 0.0 ? clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0) : 1.0;
  vec3 aLin = vec3(0.0), aTv = vec3(1.0);
  if (airy) {
    vec3 ro = -c / uR, Lc = normalize(uSunV - c);
    float bb = dot(ro, rd), cc = dot(ro, ro) - (1.0 + uAtm.x) * (1.0 + uAtm.x), disc = bb * bb - cc;
    if (disc > 0.0) {
      float sq = sqrt(disc), t0 = max(-bb - sq, 0.0), t1 = -bb + sq;
      if (c2 < R2) t1 = min(t1, length(hit) / uR);
      atmMarch(ro, rd, t0, t1, Lc, aLin, aTv);
    }
    aLin *= lt;
    if (aEdge <= 0.0) { o = vec4(aLin, 0.0); return; }
  }

  vec3 V = -rd;
  float mu = max(dot(N, V), 0.0);
  vec3 Nw = transpose(mat3(uView)) * N;
  vec3 l = transpose(uBasis) * Nw;
  float cs = cos(uSpin), sn = -sin(uSpin);   // eastward, right-handed about the axis
  vec3 p = vec3(cs*l.x - sn*l.y, sn*l.x + cs*l.y, l.z);
  float lat = l.z;
  {
    float mu1 = atan(p.y, p.x) / TAU + 0.5, mv = asin(clamp(p.z, -1.0, 1.0)) / PI + 0.5, mu2 = fract(mu1 + 0.5) - 0.5;
    float ax = dFdx(mu1), ay = dFdy(mu1), bx = dFdx(mu2), by = dFdy(mu2);
    bool alt = abs(bx) + abs(by) < abs(ax) + abs(ay);
    gUV = vec2(mu1, mv); gDx = vec2(alt ? bx : ax, dFdx(mv)); gDy = vec2(alt ? by : ay, dFdy(mv));
  }

  if (uType == 8) {
    float g = fbm(p * 16.0 + vec3(0.0, uTime * 0.04, uTime*0.02));
    float g2 = fbm(p * 5.0 - vec3(uTime * 0.015));
    float limb = pow(mu, 0.45);
    vec3 col = mix(vec3(1.0, 0.38, 0.06), vec3(1.0, 0.86, 0.58), limb);
    col *= 0.72 + 0.45 * g + 0.25 * g2;
    col *= 1.0 + (fbmH(p * 52.0 + vec3(0.0, uTime * 0.05, 0.0)) - 0.5) * 0.55 * uLod;
    float spot = smoothstep(0.70, 0.78, fbm(p * 3.6 + 2.0)) * (1.0 - smoothstep(0.35, 0.75, abs(lat)));
    col *= 1.0 - 0.72 * spot;
    col *= uEmis * (1.0 + uAudio * 0.6);
    if (uUseMap > 0.5) {
      vec3 t = mapAt(uMap, p); t *= mix(vec3(1.0), vec3(0.84, 0.62, 0.42), smoothstep(0.30, 0.95, t.g));      // active regions stay golden: bright white patches tire the eyes
      col = t * (0.55 + 0.6 * limb) * 2.1 * uEmis * (1.0 + (fbmH(p * 52.0 + vec3(0.0, uTime * 0.05, 0.0)) - 0.5) * 0.3 * uLod);
    }
    col *= uColor / vec3(1.0, 0.8, 0.4);
    if (uStyle == 2) {
      vec2 sp = vec2(atan(p.y, p.x), asin(clamp(lat,-1.0,1.0)));
      vec2 gg = abs(fract(sp * vec2(12.0, 8.0) / PI) - 0.5);
      float ln = 1.0 - smoothstep(0.0, 0.06, min(gg.x, gg.y));
      col = mix(col * 0.5, vec3(1.0,0.8,0.4) * uEmis * 1.5, ln);
    }
    o = vec4(col * aEdge, aEdge);
    return;
  }

  vec3 L = normalize(uSunV - hit);
  vec3 Nb = N;
#ifndef LITE
  if (uStyle == 0 && uLod > 0.02 && uUseMap < 0.5 && (uType == 0 || uType == 3)) {
    float e = 0.004, h0 = heightOf(p);
    vec3 g = vec3(heightOf(p + vec3(e, 0.0, 0.0)) - h0, heightOf(p + vec3(0.0, e, 0.0)) - h0, heightOf(p + vec3(0.0, 0.0, e)) - h0) / e;
    g -= p * dot(g, p);
    vec3 pb = normalize(p - g * 0.055 * uLod);
    vec3 lb = vec3(cs * pb.x + sn * pb.y, -sn * pb.x + cs * pb.y, pb.z);
    Nb = normalize(mat3(uView) * (uBasis * lb));
  }
#endif
#ifndef LITE
  // relief from the map itself (heights of a generated world, brightness of a photo map of a rocky body)
  bool rocky = uType == 0 || uType == 3 || (uMoonTint.x + uMoonTint.y + uMoonTint.z > 0.0) || (uType == 9 && uWorldKind != 1);
  if (uStyle == 0 && uUseMap > 0.5 && rocky) {
    vec2 tx = max(vec2(1.0 / 2048.0, 1.0 / 1024.0), vec2(length(gDx), length(gDy)) * 0.7);
    float h0, hu, hv;
    if (uType == 9) {
      h0 = max(textureGrad(uMap, gUV, gDx, gDy).a, 0.5); hu = max(textureGrad(uMap, gUV + vec2(tx.x, 0.0), gDx, gDy).a, 0.5); hv = max(textureGrad(uMap, gUV + vec2(0.0, tx.y), gDx, gDy).a, 0.5);
    } else {
      const vec3 LUM = vec3(0.3, 0.59, 0.11);
      h0 = dot(textureGrad(uMap, gUV, gDx, gDy).rgb, LUM); hu = dot(textureGrad(uMap, gUV + vec2(tx.x, 0.0), gDx, gDy).rgb, LUM); hv = dot(textureGrad(uMap, gUV + vec2(0.0, tx.y), gDx, gDy).rgb, LUM);
    }
    float cl = max(sqrt(1.0 - p.z * p.z), 0.05);
    vec3 e = normalize(vec3(-p.y, p.x, 0.0) + 1e-6), nn = cross(p, e);
    float k = (uType == 9 ? 0.012 : 0.006) * (0.35 + 0.65 * uLod);
    vec2 sl = clamp(vec2((hu - h0) / (tx.x * TAU * cl), (hv - h0) / (tx.y * PI)) * k, -0.6, 0.6);
    vec3 pb = normalize(p - sl.x * e - sl.y * nn);
    vec3 lb = vec3(cs * pb.x + sn * pb.y, -sn * pb.x + cs * pb.y, pb.z);
    Nb = normalize(mat3(uView) * (uBasis * lb));
  }
#endif
  float ndl = dot(N, L);
  float mu0 = max(dot(Nb, L), 0.0);
  bool airless = uType == 0 || (uMoonTint.x + uMoonTint.y + uMoonTint.z > 0.0) || (uType == 9 && uWorldKind == 3);
  bool giant = (uType >= 4 && uType <= 7) || (uType == 9 && uWorldKind == 1);
  float diff;
  if (airless) diff = mix(mu0, 2.0 * mu0 / (mu0 + max(mu, 0.05)), 0.55) * smoothstep(-0.02, 0.04, ndl);      // Lommel-Seeliger: regolith stays bright to the limb
  else if (giant) diff = pow(mu0, 1.12) * pow(max(mu, 0.05), 0.12) * smoothstep(-0.10, 0.08, ndl) * 1.08;    // Minnaert: deep atmospheres darken at the limb
  else diff = clamp(dot(Nb, L) * 1.04 + 0.03, 0.0, 1.0) * smoothstep(-0.10, 0.08, ndl);
  vec3 sunT = (airy ? atmGroundSun(ndl) : vec3(1.0)) * lt;
  float rim = pow(1.0 - mu, 3.0);
  float shadow = 1.0;
  if (uType == 5 || (uType == 9 && uRingSeed > 0.0)) {
    float den = dot(L, uRingN);
    if (abs(den) > 1e-4) {
      float t = dot(c - hit, uRingN) / den;
      if (t > 0.0) { float rr = length(hit + L * t - c) / uR; shadow = mix(1.0, exp(-ringTau(rr) / max(abs(den), 0.04)), 0.92); }
    }
  }

  vec3 col; float alpha = aEdge; float cloudCover = 0.0;
  if (uStyle == 0) {
    float spec; vec3 night, atm; float atmK;
    vec3 alb = surface(p, lat, spec, night, atm, atmK);
    if (uUseMap > 0.5) {
      vec3 t = mapAt(uMap, p);
      t *= 1.0 + (fbmH(p * 60.0) - 0.5) * 0.22 * uLod;                    // keeps close-ups crisp beyond the map's resolution
      if (uType == 2) {
        float water = smoothstep(0.02, 0.10, t.b - max(t.r, t.g) * 0.92);
        vec2 cw = textureGrad(uClouds, gUV + vec2(uCloudRot, 0.0), gDx, gDy).rg * uCloudAmt;
        float cl = clamp(cw.x * 0.96 + cw.y * 0.4, 0.0, 1.0);
        cl = clamp(cl * (0.9 + 0.2 * fbmH(p * 60.0) * uLod), 0.0, 1.0);
        alb = mix(t * mix(1.15, 0.72, water), vec3(0.92, 0.94, 0.97), cl); cloudCover = cl;   // deep water is darker than the map suggests
        spec = water * (1.0 - cl);
        vec3 nt = mapAt(uMap2, p);
        night = nt * nt * vec3(1.0, 0.78, 0.50) * 3.2 * (1.0 - cl * 0.8);
      } else if (uType == 9) {
        float hg = textureGrad(uMap, gUV, gDx, gDy).a;
        alb = t;
        if (uWorldKind == 2) {                                   // molten seas and cracks glow on their own
          float lv = clamp(1.0 - 2.0 * hg, 0.0, 1.0);
          night = vec3(1.0, 0.32, 0.05) * lv * (1.6 + 0.8 * fbm(p * 30.0 + uTime * 0.05));
          alb = mix(alb, vec3(0.35, 0.08, 0.02), lv);
          spec = 0.0;
        } else if (uWorldKind != 1 && uWorldKind != 3) {
          vec2 cw = textureGrad(uClouds, gUV + vec2(uCloudRot, 0.0), gDx, gDy).rg * uCloudAmt;
          float cl = clamp(cw.x * 0.96 + cw.y * 0.4, 0.0, 1.0);
          spec = smoothstep(0.5, 0.49, hg) * (1.0 - cl);
          alb = mix(alb, vec3(0.92, 0.94, 0.97), cl); cloudCover = cl;
        } else spec = 0.0;
        if (uWorldKind == 1) { spec = 0.0; night = uGlow * (0.75 + 0.5 * fbm(p * 9.0 + vec3(0.0, 0.0, uTime * 0.02))); }   // the hottest giants glow with their own heat
      } else alb = t * (uType == 1 ? 0.95 : 1.12);
    }
    if (uMoonTint.x + uMoonTint.y + uMoonTint.z > 0.0) alb *= uMoonTint;
#ifndef LITE
    if ((uType == 2 || (uType == 9 && uWorldKind != 1 && uWorldKind != 2 && uWorldKind != 3)) && uUseMap > 0.5 && uCloudAmt > 0.0) {   // cloud shadows
      vec3 Lo = transpose(uBasis) * (transpose(mat3(uView)) * L);
      Lo = vec3(cs * Lo.x - sn * Lo.y, sn * Lo.x + cs * Lo.y, Lo.z);
      vec3 ps = normalize(p + Lo * 0.012);
      vec2 us = vec2(atan(ps.y, ps.x) / TAU + 0.5 + uCloudRot, asin(clamp(ps.z, -1.0, 1.0)) / PI + 0.5);
      float cls = textureGrad(uClouds, us, gDx, gDy).r * uCloudAmt;
      shadow *= 1.0 - 0.5 * cls * (1.0 - cloudCover) * smoothstep(0.0, 0.2, ndl);   // on the ground, not on the clouds
    }
#endif
    col = alb * diff * shadow * 1.28 * mix(sunT, sqrt(sunT), cloudCover) + alb * 0.012;
    col += alb * pow(1.0 - mu, 2.0) * 0.18 * clamp(ndl + 0.5, 0.0, 1.0);
    vec3 H2 = normalize(L + V);
    {  // GGX glint on water, Schlick Fresnel
      float nh = max(dot(N, H2), 0.0), a2 = 0.0009 + 0.006 * (1.0 - uLod);
      float dd = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * dd * dd);
      float F = 0.02 + 0.98 * pow(1.0 - max(dot(V, H2), 0.0), 5.0);
      col += sunT * vec3(1.0, 0.96, 0.9) * (D * F * 0.25 * max(ndl, 0.0) + pow(nh, 12.0) * 0.05) * spec * step(0.0, ndl);
    }
    col += night * uNight * (1.0 - smoothstep(-0.15, 0.1, ndl));
#ifndef LITE
    // Stylised auroral ovals in the rotating Earth frame. Use unit-circle
    // coordinates so both the folds and the moving rays join across longitude.
    if (uType == 2 && airy && uLod > 0.04 && ndl < 0.1 && abs(lat) > 0.68) {
      float pole = abs(dot(p, normalize(vec3(0.06,-0.15,1.0))));
      vec2 az = p.xy / max(length(p.xy),0.001);
      float phase = uTime*0.12;
      float wave = vnoise(vec3(az*3.5,phase));
      float ray = vnoise(vec3(az*43.0,phase*2.0));
      float arc = (pole - 0.92 + (wave-0.5)*0.09 + 0.006*sin(az.x*36.0+phase))*64.0;
      vec3 curtain = vec3(0.04,1.0,0.55)*exp(-arc*arc);
      curtain += vec3(0.38,0.12,0.74)*exp(-0.55*(arc-1.6)*(arc-1.6));
      col += curtain*(0.12+ray*ray)*smoothstep(0.04,0.42,uLod)*(1.0-smoothstep(-0.45,0.1,ndl));
    }
#endif
    if (!airy) col += atm * atmK * (rim * 1.3 + pow(1.0 - mu, 1.4) * 0.10) * clamp(ndl + 0.45, 0.0, 1.0);
  } else if (uStyle == 1) {
    col = uColor * (0.18 + diff * 0.7) + uColor * pow(rim + 0.05, 1.3) * 3.2;
    col += vec3(1.0) * pow(max(ndl,0.0), 12.0) * 0.4;
  } else {
    vec2 sp = vec2(atan(p.y, p.x), asin(clamp(lat,-1.0,1.0)));
    vec2 f = sp * vec2(12.0, 9.0) / PI;
    vec2 gg = abs(fract(f) - 0.5); vec2 fw = fwidth(f) * 1.2;
    float ln = 1.0 - smoothstep(0.0, 1.0, min(gg.x / max(fw.x,1e-4), gg.y / max(fw.y,1e-4)) * 0.5);
    float k = clamp(ln * 0.9 + rim * 1.2 + 0.12, 0.0, 1.0);
    col = uColor * (ln * 2.2 + rim * 2.0 + 0.1) * (0.5 + 0.5 * diff);
    alpha *= k;
  }
  o = vec4(col * aTv * alpha + aLin, alpha);
}`;

// a plain lit sphere: on a first visit (empty shader cache) Direct3D needs many seconds to build the real surfaces,
// and this stands in for each body until its own build is ready
const FS_BODY_MIN = H + `
in vec3 vPos; out vec4 o;
uniform mat4 uProj; uniform vec3 uCenterV, uColor, uSunV, uLightTint, uMoonTint; uniform float uR, uFocal, uEmis; uniform int uType;
void main(){
  vec3 rd = normalize(vPos), c = uCenterV;
  float b = dot(rd, c);
  if (b <= 0.0) discard;
  float c2 = dot(c, c) - b * b, R2 = uR * uR;
  float aEdge = clamp((uR - sqrt(max(c2, 0.0))) / (b / uFocal) + 0.5, 0.0, 1.0);
  if (aEdge <= 0.0) discard;
  vec3 hit, N;
  if (c2 >= R2) { N = normalize(rd * b - c); hit = c + N * uR; }
  else { float t = b - sqrt(R2 - c2); hit = rd * t; N = (hit - c) / uR; }
  vec4 clip = uProj * vec4(hit, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  vec3 col;
  if (uType == 8) col = vec3(1.0, 0.82, 0.55) * (0.6 + 0.4 * max(dot(N, -rd), 0.0)) * 2.1 * uEmis;   // a star
  else {
    const vec3 ALB[8] = vec3[8](vec3(0.55, 0.52, 0.50), vec3(0.90, 0.80, 0.62), vec3(0.24, 0.40, 0.66), vec3(0.72, 0.42, 0.28),
                                vec3(0.78, 0.68, 0.54), vec3(0.86, 0.78, 0.60), vec3(0.62, 0.82, 0.88), vec3(0.32, 0.46, 0.84));
    vec3 alb = uType == 9 ? uColor : ALB[clamp(uType, 0, 7)];
    if (dot(uMoonTint, vec3(1.0)) > 0.0) alb = vec3(0.5) * uMoonTint;
    vec3 lt = dot(uLightTint, vec3(1.0)) > 0.0 ? uLightTint : vec3(1.0);
    col = alb * lt * (max(dot(N, normalize(uSunV - hit)), 0.0) * 1.2 + 0.012);
  }
  o = vec4(col * aEdge, aEdge);
}`;

const FS_CORONA = H + NOISE + `
in vec3 vPos; in vec2 vQ; out vec4 o;
uniform float uTime, uGain, uAudio, uDisc; uniform vec3 uTint;
void main(){
  float r = length(vQ);
  if (r > 1.0) discard;
  float ang = atan(vQ.y, vQ.x);
  // a corona, not a lamp: tight around the disc, combed into streamers further out, and gone (with zero slope) at the rim,
  // so no edge of the glow can ever be seen against the sky
  float rays = fbm3(vec3(cos(ang) * 2.6, sin(ang) * 2.6, uTime * 0.05 - r * 1.2));
  float comb = fbm3(vec3(cos(ang) * 9.0, sin(ang) * 9.0, uTime * 0.03));
  float rim = (1.0 - r) * (1.0 - r); rim *= rim;
  float core = exp(-r * 15.0) * 1.15;
  float halo = rim / (1.0 + 46.0 * r * r) * (0.30 + 0.75 * rays * (0.55 + 0.9 * comb));
  float f = core * (1.0 - r) + halo * 0.95;
  // Fine radial streamers and looping prominences fade below pixel scale.
  float pixel = max(fwidth(r),0.0001);
  vec3 light = uTint * f;
  if (uDisc > 0.0) {
    float h = max(0.0,r/uDisc-1.0);
    float aa = smoothstep(5.0,22.0,uDisc/pixel);
    float twist = ang + 0.035*comb + 0.012*h;
    float arch = 0.26*abs(sin(11.0*twist + 0.35*sin(uTime*0.22)));
    float loop = exp(-abs(h-arch)*32.0)*smoothstep(0.43,0.69,rays);
    float filaments = pow(0.5+0.5*sin(66.0*twist + 7.0*rays),4.0);
    light += vec3(1.0,0.32,0.075) * aa * (loop*0.95 + exp(-h*2.6)*(0.28+filaments*0.6));
    light += uTint * rim * (0.12+0.32*rays)*comb;
  }
  o = vec4(light * uGain * (1.0 + uAudio * 0.8), 0.0);
}`;

// ── planetary rings ──
const VS_RING = H + `
uniform mat4 uVP; uniform vec3 uCenter, uA1, uA2; uniform float uR, uOut;
out vec2 vQ; out vec3 vW;
void main(){
  vec2 c = vec2((gl_VertexID == 1 || gl_VertexID == 3) ? 1.0 : -1.0, (gl_VertexID >= 2) ? 1.0 : -1.0) * uOut;
  vec3 w = uCenter + (uA1 * c.x + uA2 * c.y) * uR;
  vQ = c; vW = w;
  gl_Position = uVP * vec4(w, 1.0);
}`;
const FS_RING = H + NOISE + `
in vec2 vQ; in vec3 vW; out vec4 o;
uniform vec3 uCenter, uSun, uCam, uN, uTint; uniform float uR; uniform int uType, uStyle;
uniform float uRingSeed; uniform vec3 uLightTint;
// ring optical depth by radius in planet radii, from the measured profiles (Saturn: C, B, Cassini division, A with the
// Encke and Keeler gaps, F; Uranus: rings 6, 5, 4, alpha, beta, eta, gamma, delta and epsilon)
float rband(float r, float a, float b){ return smoothstep(a - 0.002, a + 0.002, r) * (1.0 - smoothstep(b - 0.002, b + 0.002, r)); }
float rnoise(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 91.7) * 4375.85), fract(sin((i + 1.0) * 91.7) * 4375.85), f); }
// a generated ring system, all from one seed (radii in planet radii, inside the Roche limit for ice, ~2.44):
// a faint inner sheet, a dense main ring, gaps cleared by resonances with moons, sometimes a narrow shepherded ringlet
float genRing(float r, float s){
  float r0 = 1.22 + 0.22 * fract(s * 3.17), r1 = 1.95 + 0.42 * fract(s * 7.31);
  float x = (r - r0) / (r1 - r0), t = 0.0;
  if (x > -0.02 && x < 1.02) {
    // like Saturn's C, B and A rings: a faint dusty sheet, a dense bright band, then a thinner outer ring
    float split = 0.58 + 0.08 * fract(s * 2.71), dense = smoothstep(0.12, 0.30, x) * (1.0 - smoothstep(split - 0.03, split + 0.02, x));
    t = 0.06 + 0.16 * smoothstep(0.0, 0.14, x) + (0.75 + 1.05 * fract(s * 5.93)) * dense
      + (0.28 + 0.25 * fract(s * 8.17)) * smoothstep(split + 0.02, split + 0.07, x) * (1.0 - smoothstep(0.95, 1.0, x));
    t *= smoothstep(-0.02, 0.02, x) * (1.0 - smoothstep(0.97, 1.02, x));
    t *= 0.55 + 0.45 * rnoise(r * (26.0 + 18.0 * fract(s * 2.3)) + s * 11.0);         // broad ringlets
    t *= 0.74 + 0.52 * rnoise(r * (170.0 + 90.0 * fract(s * 9.1)) + s * 31.0);        // fine ringlets
    for (int i = 0; i < 3; i++) {                                                     // gaps opened by resonances with moons
      float fi = float(i), gp = 0.30 + 0.62 * fract(s * (2.37 + fi * 1.37)), gw = 0.004 + 0.022 * fract(s * (4.13 + fi * 0.71));
      t *= 1.0 - 0.94 * (1.0 - smoothstep(gw * 0.5, gw, abs(x - gp)));
    }
  }
  t += 0.6 * exp(-pow((r - r1 - 0.09 - 0.05 * fract(s * 6.1)) / 0.004, 2.0)) * step(0.45, fract(s * 11.3));
  return t;
}
float ringTau(float r){
  if (uType == 9) return genRing(r, uRingSeed);
  if (uType == 5) {
    float t = 0.0;
    t += (0.05 + 0.07 * smoothstep(1.40, 1.50, r) + 0.18 * pow(rnoise(r * 70.0), 6.0)) * rband(r, 1.239, 1.527) * (1.0 - 0.8 * rband(r, 1.290, 1.294)) * (1.0 - 0.8 * rband(r, 1.448, 1.454));
    t += mix(0.9, 2.8, smoothstep(1.53, 1.68, r)) * (0.7 + 0.6 * rnoise(r * 240.0)) * rband(r, 1.527, 1.951);
    t += 0.09 * rband(r, 1.962, 2.031) * (0.6 + 0.8 * rnoise(r * 400.0));
    t += 0.55 * rband(r, 2.031, 2.269) * (1.0 - rband(r, 2.2105, 2.2165)) * (1.0 - rband(r, 2.2635, 2.2655)) * (0.8 + 0.4 * rnoise(r * 300.0)) * (1.0 + 0.35 * smoothstep(2.2, 2.26, r));
    t += 0.5 * exp(-pow((r - 2.326) / 0.0015, 2.0));
    return t * (0.85 + 0.3 * rnoise(r * 1300.0));
  }
  float t = 0.0;
  t += 0.35 * (exp(-pow((r - 1.637) / 0.0025, 2.0)) + exp(-pow((r - 1.652) / 0.0025, 2.0)) + exp(-pow((r - 1.666) / 0.0025, 2.0)));
  t += 0.45 * (exp(-pow((r - 1.750) / 0.003, 2.0)) + exp(-pow((r - 1.787) / 0.003, 2.0))) + 0.25 * exp(-pow((r - 1.846) / 0.0025, 2.0));
  t += 0.45 * (exp(-pow((r - 1.863) / 0.0025, 2.0)) + exp(-pow((r - 1.890) / 0.003, 2.0))) + 1.1 * exp(-pow((r - 2.001) / 0.007, 2.0));
  return t;
}
vec3 ringAlbedo(float r){
  if (uType == 9) {
    float r0 = 1.22 + 0.22 * fract(uRingSeed * 3.17), r1 = 1.95 + 0.42 * fract(uRingSeed * 7.31), x = clamp((r - r0) / (r1 - r0), 0.0, 1.0);
    vec3 base = mix(vec3(0.82, 0.80, 0.76), uTint, 0.6);
    vec3 c = mix(base * vec3(0.66, 0.64, 0.62), base * 1.06, smoothstep(0.08, 0.3, x));                // dusty inside, icy in the main band
    c *= mix(vec3(0.86, 0.83, 0.80), vec3(1.05, 1.03, 1.0), rnoise(r * 14.0 + uRingSeed * 5.0));        // slow changes of tone
    return c * (0.88 + 0.24 * rnoise(r * 420.0 + uRingSeed * 37.0));
  }
  if (uType != 5) return vec3(0.42, 0.42, 0.44);
  vec3 c = vec3(0.50, 0.46, 0.41);                                               // C ring: dusty, dark
  c = mix(c, vec3(0.93, 0.84, 0.68), smoothstep(1.52, 1.56, r));                  // B ring: bright ice
  c = mix(c, vec3(0.62, 0.58, 0.53), smoothstep(1.94, 1.96, r));                  // Cassini division
  c = mix(c, vec3(0.83, 0.77, 0.66), smoothstep(2.02, 2.04, r));                  // A ring
  return c * (0.9 + 0.2 * rnoise(r * 520.0));
}
void main(){
  float r = length(vQ);
  float fw = fwidth(r);   // when the ringlets are finer than a pixel, average them instead of aliasing
  float tau = fw > 0.004 ? (ringTau(r - fw * 0.4) + ringTau(r - fw * 0.13) + ringTau(r + fw * 0.13) + ringTau(r + fw * 0.4)) * 0.25 : ringTau(r);
  if (tau < 0.002) discard;
  vec3 toSun = normalize(uSun - vW), Vd = normalize(uCam - vW);
  float mu = max(abs(dot(uN, Vd)), 0.015), mu0 = max(abs(dot(uN, toSun)), 0.015);
  float a = 1.0 - exp(-tau / mu);                                                // more opaque the more edge-on
  bool litFace = dot(uN, toSun) * dot(uN, Vd) > 0.0;
  float I;
  if (litFace) I = mu0 / (mu + mu0) * (1.0 - exp(-tau * (1.0 / mu + 1.0 / mu0)));
  else I = abs(mu0 - mu) < 1e-3 ? tau / mu * exp(-tau / mu) : mu0 / (mu0 - mu) * (exp(-tau / mu0) - exp(-tau / mu));
  float g = dot(-Vd, toSun);                                                     // looking toward the star: dust lights up
  float fwd = 1.0 + 3.0 * pow(max(g, 0.0), 8.0) * (1.0 - smoothstep(0.2, 1.2, tau));
  // the planet's shadow (the Sun is almost a point: a narrow penumbra)
  vec3 oc = vW - uCenter;
  float b = dot(oc, toSun), dperp = sqrt(max(dot(oc, oc) - b * b, 0.0));
  float sh = b < 0.0 ? mix(0.02, 1.0, smoothstep(uR * 0.985, uR * 1.02, dperp)) : 1.0;
  vec3 col = ringAlbedo(r) * I * 2.6 * fwd * sh;
  col *= dot(uLightTint, vec3(1.0)) > 0.0 ? uLightTint : vec3(1.0);
  if (uStyle != 0) { col = uTint * 1.6 * a; }
  o = vec4(col, a);
}`;

// Deterministic illustrative main belt. Map semimajor axes to the compressed
// Mars–Jupiter gap. Solve Kepler twice for the deliberately small eccentricities.
const VS_BELT = H + `
uniform mat4 uVP;
uniform vec3 uSun, uX, uY, uNormal;
uniform float uClock, uPower, uFocal, uScale, uGain;
out vec3 vFlux;
float seed(uint x) {
  x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u;
  return float(x >> 8u) / 16777216.0;
}
void main() {
  uint id = uint(gl_VertexID) * 9u;
  float t = (seed(id)+seed(id+1u))*0.5;
  float a = mix(2.1,3.3,t), e = seed(id+2u)*0.049;
  float M = TAU * fract(seed(id+3u) + uClock / pow(a,1.5*uPower));
  float E = M + e*sin(M);
  E -= (E-e*sin(E)-M)/(1.0-e*cos(E));
  float w = TAU*seed(id+4u), tilt = (seed(id+5u)-0.5)*0.17;
  vec3 X = cos(w)*uX + sin(w)*uY;
  vec3 Y = cos(tilt)*(cos(w)*uY - sin(w)*uX) + sin(tilt)*uNormal;
  vec3 offset = mix(8.25,9.48,t) * ((cos(E)-e)*X + sqrt(1.0-e*e)*sin(E)*Y);
  gl_Position = uVP*vec4(uSun+offset,1.0);
  float z = max(0.01,gl_Position.w), size = seed(id+6u);
  gl_PointSize = clamp((0.055+0.15*size*size)*uFocal/z,1.8,6.0*uScale);
  vFlux = mix(vec3(0.49,0.67,0.89),vec3(1.0,0.72,0.48),seed(id+7u))
    * (0.035+size*size*0.34)*uGain*smoothstep(0.7,4.0,z);
}`;
const FS_BELT = H + `
in vec3 vFlux; out vec4 o;
void main(){
  vec2 p = gl_PointCoord*2.0-1.0;
  float d = max(0.0,1.0-dot(p,p));
  o = vec4(vFlux*d*d,0.0);
}`;

// ── analytic helical trails ──
const PATH = `
uniform float uTheta, uOmega, uRg, uAmp, uK, uCosT, uSinT;
vec3 sunAt(float age){ float th = uTheta - uOmega * age; return vec3(uRg * cos(th), uAmp * sin(uK * th), uRg * sin(th)); }
vec3 pathPos(float age, float R, float phase, float w){
  float th = uTheta - uOmega * age;
  float c = cos(th), s = sin(th);
  vec3 S = vec3(uRg * c, uAmp * sin(uK * th), uRg * s);
  vec3 rh = vec3(c, 0.0, s);
  vec3 e2 = vec3(-s * uCosT, uSinT, c * uCosT);
  float ph = phase - w * age;
  return S + R * (cos(ph) * rh + sin(ph) * e2);
}
`;
const VS_TRAIL = H + PATH + `
uniform mat4 uVP; uniform vec2 uViewport; uniform float uFocal; uniform vec3 uHeadP;
uniform float uR, uPhase, uW, uAge0, uAge1, uSegs, uWidth, uWorldW;
out float vS; out float vSide; out float vD;
const float NW = 0.02;
vec4 at(float s, out vec3 p){ p = pathPos(mix(uAge0, uAge1, s), uR, uPhase, uW); return uVP * vec4(p, 1.0); }
vec2 px(vec4 c){ return c.xy / c.w * uViewport * 0.5; }
// One strip of four corners per piece. A joint is cut along the bisector of the two pieces that meet there, and both work it
// out from the same three points, so they share an edge exactly: no gap, and no overlap that would shine twice as bright.
void main(){
  float endF = float(gl_VertexID & 1), side = (gl_VertexID & 2) == 0 ? -1.0 : 1.0;
  float k = float(gl_InstanceID) + endF; vec3 P, q;
  vec4 a = at((k - 1.0) / uSegs, q), c = at(k / uSegs, P), b = at((k + 1.0) / uSegs, q);
  vec4 other = endF > 0.5 ? a : b;
  vS = k / uSegs; vSide = side; vD = distance(P, uHeadP);
  if (c.w < NW && other.w < NW) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (c.w < NW) c = mix(c, other, (NW - c.w) / (other.w - c.w));
  if (a.w < NW) a = c; if (b.w < NW) b = c;
  vec2 pc = px(c), dA = pc - px(a), dB = px(b) - pc; float lA = length(dA), lB = length(dB);
  dA = lA > 1e-4 ? dA / lA : vec2(0.0); dB = lB > 1e-4 ? dB / lB : dA; if (lA <= 1e-4) dA = dB;
  if (dot(dB, dB) < 0.5) { dA = dB = vec2(1.0, 0.0); }
  vec2 t = dA + dB; float lt = length(t); t = lt > 1e-3 ? t / lt : dB;
  float w = max(uWidth, uWorldW * uFocal / c.w) / max(dot(t, dB), 0.6);
  c.xy += vec2(-t.y, t.x) * side * w * 0.5 / (uViewport * 0.5) * c.w;
  gl_Position = c;
}`;
const FS_TRAIL = H + `
in float vS; in float vSide; in float vD; out vec4 o;
uniform vec3 uColor, uColor2; uniform float uGain, uFadePow, uHead, uDash, uStyle, uDots, uClear;
void main(){
  float x = vSide;
  float core = exp(-x * x * 26.0);
  float halo = exp(-x * x * 3.5);
  float prof = uStyle == 1.0 ? exp(-x*x*9.0) : core * 1.0 + halo * 0.32;
  float fade = uFadePow > 0.0 ? pow(max(1.0 - vS, 0.0), uFadePow) : 1.0;
  fade *= (1.0 - smoothstep(0.97, 1.0, vS));
  if (uDash > 0.0) fade *= step(0.45, fract(vS * uDash));
  if (uStyle == 2.0) { float k = fract(vS * uDots); fade *= pow(1.0 - abs(k - 0.5) * 2.0, 6.0) * 2.5; }
  float head = uHead * exp(-vS * 70.0);
  // a trail is the path of the body's centre: where it runs toward the camera it would show as a bright dot on the body's face
  if (uClear > 0.0) { float k = smoothstep(uClear * 0.95, uClear * 1.9, vD); fade *= k; head *= k; }
  vec3 col = mix(uColor, uColor2, vS);
  if (uStyle == 0.0 && uHead > 0.0) {
    // A hot core over a coloured sheath. Broaden subpixel cores without
    // adding energy, so oblique strands survive at reduced resolution.
    float variance = 1.0 + min(12.0, 4.3 * fwidth(x) * fwidth(x));
    float centre = exp(-26.0*x*x/variance) * inversesqrt(variance);
    prof = centre * 1.14 + halo * 0.31;
    col = mix(col*col, col, 0.45+0.48*centre);
  }
  o = vec4(col * prof * (fade + head) * uGain, 0.0);
}`;

// ── drop lines from the solar path to the galactic plane ──
const VS_DROP = H + PATH + `
uniform mat4 uVP; uniform vec2 uViewport; uniform float uStep, uCount, uWidth;
out float vK; out float vT; out float vSide;
void main(){
  int vid = gl_VertexID;
  float endF = (vid == 1 || vid == 2 || vid == 4) ? 1.0 : 0.0;
  float side = (vid == 2 || vid == 4 || vid == 5) ? 1.0 : -1.0;
  float k = float(gl_InstanceID);
  vec3 top = sunAt(k * uStep);
  vec3 bot = vec3(top.x, 0.0, top.z);
  vec4 c0 = uVP * vec4(top, 1.0), c1 = uVP * vec4(bot, 1.0);
  if (c0.w < 0.05 || c1.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vK = 1.0; vT = 0.0; vSide = 0.0; return; }
  vec2 p0 = c0.xy / c0.w * uViewport * 0.5, p1 = c1.xy / c1.w * uViewport * 0.5;
  vec2 d = p1 - p0; float L = length(d);
  vec2 dir = L > 1e-5 ? d / L : vec2(0.0, 1.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 c = endF > 0.5 ? c1 : c0;
  c.xy += nrm * side * uWidth * 0.5 / (uViewport * 0.5) * c.w;
  gl_Position = c;
  vK = k / uCount; vT = endF; vSide = side;
}`;
const FS_DROP = H + `
in float vK; in float vT; in float vSide; out vec4 o;
uniform vec3 uColor; uniform float uGain;
void main(){
  float a = pow(1.0 - vK, 1.4) * (1.0 - vT * 0.75) * exp(-vSide * vSide * 3.0);
  o = vec4(uColor * a * uGain, 0.0);
}`;

// ── galactic plane polar grid ──
const VS_PLANE = H + `
uniform mat4 uVP; uniform float uSize; out vec2 vP;
void main(){ vec2 c = vec2((gl_VertexID == 1 || gl_VertexID == 3) ? 1.0 : -1.0, (gl_VertexID >= 2) ? 1.0 : -1.0) * uSize;
  vP = c; gl_Position = uVP * vec4(c.x, 0.0, c.y, 1.0); }`;
const FS_PLANE = H + `
in vec2 vP; out vec4 o; uniform vec3 uColor; uniform float uGain, uSize, uSunR;
void main(){
  float r = length(vP);
  float a = atan(vP.y, vP.x);
  float rr = r / 250.0;
  float fr = fwidth(rr);
  float ring = 1.0 - smoothstep(0.0, fr * 1.5, abs(fract(rr + 0.5) - 0.5));
  float sp = a / (TAU / 24.0);
  float fs = fwidth(sp);
  float spoke = (1.0 - smoothstep(0.0, fs * 1.5, abs(fract(sp + 0.5) - 0.5))) * smoothstep(80.0, 260.0, r);
  float sunRing = 1.0 - smoothstep(0.0, fwidth(r) * 2.0, abs(r - uSunR));
  float g = max(ring * 0.8, spoke * 0.45) + sunRing * 1.2;
  g *= smoothstep(uSize, uSize * 0.55, r);
  o = vec4(uColor * g * uGain, 0.0);
}`;

// ── heliosphere shell ──
const VS_HELIO = H + NOISE + `
layout(location=0) in vec3 aDir;
uniform mat4 uVP; uniform vec3 uSun, uM, uB1, uB2; uniform float uR0, uScale, uTime;
out vec3 vW; out vec3 vN; out vec3 vL;
void main(){
  vec3 d = aDir;
  vec3 wd = d.x * uM + d.y * uB1 + d.z * uB2;
  float cth = d.x;
  float tail = pow(max(0.0, -cth), 1.35);
  float r = uR0 * uScale * (1.0 + 1.9 * tail) * (1.0 - 0.10 * max(cth, 0.0));
  r *= 1.0 + 0.015 * sin(atan(d.z, d.y) * 3.0 + uTime * 0.4 + cth * 4.0) * (1.0 - cth);
  vec3 w = uSun + wd * r;
  vW = w; vN = wd; vL = d;
  gl_Position = uVP * vec4(w, 1.0);
}`;
const FS_HELIO = H + NOISE + `
in vec3 vW; in vec3 vN; in vec3 vL; out vec4 o;
uniform vec3 uCam; uniform float uTime, uGain, uLayer;
void main(){
  vec3 V = normalize(uCam - vW);
  vec3 Nt = normalize(cross(dFdx(vW), dFdy(vW)));
  float f = 1.0 - abs(dot(Nt, V));
  float fres = pow(f, 3.2);
  float cth = vL.x;
  float az = atan(vL.z, vL.y);
  float flow = fbm3(vec3(acos(clamp(cth,-1.0,1.0)) * 3.0 - uTime * 0.35, cos(az) * 2.0, sin(az) * 2.0));
  float streak = 0.55 + 0.9 * smoothstep(0.35, 0.8, flow);
  vec3 nose = vec3(1.0, 0.42, 0.16), body = vec3(0.22, 0.62, 1.0), tailc = vec3(0.35, 0.3, 0.95);
  vec3 col = mix(body, nose, smoothstep(0.05, 0.8, cth));
  col = mix(col, tailc, smoothstep(-0.2, -0.9, cth));
  float a;
  if (uLayer < 0.5) a = fres * streak * 0.9 + 0.006;
  else if (uLayer < 1.5) { col = vec3(0.4, 0.9, 1.0); a = fres * 0.35; }
  else { col = vec3(1.0, 0.35, 0.18); a = fres * smoothstep(-0.3, 0.6, cth) * 0.55 * streak; }
  o = vec4(col * a * uGain, 0.0);
}`;

// ── interstellar wind streaks around the heliosphere ──
const VS_ISM = H + `
uniform mat4 uVP; uniform vec2 uViewport; uniform vec3 uSun, uM, uB1, uB2; uniform float uR0, uTime;
out float vA; out float vSide;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float halfW(float x){
  float xn = x / uR0;
  if (xn > 1.0) return 0.0;
  float w = sqrt(clamp(1.0 - xn, 0.0, 2.0)) * 1.05;
  if (xn < 0.0) w = 1.05 * sqrt(1.0 - xn) * (1.0 + 0.25 * (-xn));
  return w * uR0 * 1.15;
}
vec3 flowPos(float x, float b, float psi){
  float rho = sqrt(b * b + pow(halfW(x), 2.0));
  return uSun + uM * x + (uB1 * cos(psi) + uB2 * sin(psi)) * rho;
}
void main(){
  int vid = gl_VertexID;
  float endF = (vid == 1 || vid == 2 || vid == 4) ? 1.0 : 0.0;
  float side = (vid == 2 || vid == 4 || vid == 5) ? 1.0 : -1.0;
  float id = float(gl_InstanceID);
  float b = uR0 * 2.6 * sqrt(h1(id + 1.3)) + uR0 * 0.05;
  float psi = h1(id + 7.9) * TAU;
  float span = uR0 * 9.0;
  float ph = fract(h1(id + 3.3) + uTime * (0.035 + 0.02 * h1(id + 11.0)));
  float x0 = uR0 * 3.0 - ph * span;
  float len = uR0 * 0.22;
  float xa = x0, xb = x0 + len;
  vec4 c0 = uVP * vec4(flowPos(xa, b, psi), 1.0), c1 = uVP * vec4(flowPos(xb, b, psi), 1.0);
  if (c0.w < 0.05 || c1.w < 0.05) { gl_Position = vec4(2.0,2.0,2.0,1.0); vA = 0.0; vSide = 0.0; return; }
  vec2 p0 = c0.xy / c0.w * uViewport * 0.5, p1 = c1.xy / c1.w * uViewport * 0.5;
  vec2 d = p1 - p0; float L = length(d); vec2 dir = L > 1e-5 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 c = endF > 0.5 ? c1 : c0;
  c.xy += nrm * side * 1.6 / (uViewport * 0.5) * c.w;
  gl_Position = c;
  float edge = smoothstep(0.0, 0.12, ph) * smoothstep(1.0, 0.8, ph);
  vA = edge * (endF > 0.5 ? 0.0 : 1.0); vSide = side;
}`;
const FS_ISM = H + `
in float vA; in float vSide; out vec4 o; uniform float uGain;
void main(){ o = vec4(vec3(0.55, 0.75, 1.0) * vA * exp(-vSide*vSide*2.5) * uGain, 0.0); }`;

// ── spacetime fabric sheet ──
const VS_FABRIC = H + `
layout(location=0) in vec2 aUV;
uniform mat4 uVP; uniform vec3 uSun, uE1, uE2, uN; uniform float uL, uDK; uniform vec4 uMass[9]; uniform vec4 uWave; uniform vec2 uWaveC;
out vec2 vQ; out float vDepth; out float vR;
float well(vec2 q){
  float d = 0.0;
  for (int i = 0; i < 9; i++){ vec4 m = uMass[i]; vec2 dq = q - m.xy; d += m.z / sqrt(dot(dq, dq) + m.w * m.w); }
  return d;
}
void main(){
  vec2 q = aUV * uL;
  float d = max(well(q) - well(vec2(uL, 0.0)), 0.0);
  vec2 qw = q - uWaveC; float rr = length(qw);
  d += uWave.x * sin(rr * uWave.y - uWave.z + 2.0 * atan(qw.y, qw.x)) * smoothstep(uWave.w, uWave.w + 9.0, rr) * (1.0 - smoothstep(uL * 0.72, uL, rr));
  vec3 w = uSun + uE1 * q.x + uE2 * q.y - uN * (d * uDK);
  vQ = q; vDepth = d; vR = length(q);
  gl_Position = uVP * vec4(w, 1.0);
}`;
const FS_FABRIC = H + `
in vec2 vQ; in float vDepth; in float vR; out vec4 o;
uniform float uL, uSpacing, uGain, uTime; uniform vec2 uScroll; uniform vec3 uColor; uniform float uOrb[8];
void main(){
  vec2 g = (vQ + uScroll) / uSpacing;
  vec2 fw = fwidth(g);
  vec2 gd = abs(fract(g + 0.5) - 0.5) / max(fw, vec2(1e-4));
  float line = 1.0 - smoothstep(0.0, 1.4, min(gd.x, gd.y));
  float fade = smoothstep(uL, uL * 0.45, vR);
  float glow = 1.0 + vDepth * 0.06;
  float orb = 0.0;
  for (int i = 0; i < 8; i++){ float dd = abs(vR - uOrb[i]); orb += 1.0 - smoothstep(0.0, fwidth(vR) * 1.8, dd); }
  vec3 col = uColor * (line * 0.85 * glow + 0.035) + vec3(1.0, 0.85, 0.6) * orb * 0.35;
  float pulse = 0.5 + 0.5 * sin(vR * 0.35 - uTime * 1.2);
  col += uColor * 0.06 * pulse * smoothstep(uL*0.6, 0.0, vR);
  o = vec4(col * fade * uGain, 0.0);
}`;

// ── post processing ──
const FS_PRE = H + `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThresh;
// a single NaN/Inf pixel (some drivers produce one at a silhouette) would be smeared over the whole frame by the blur: drop it here
vec3 safe3(vec3 c){ return (c.r >= 0.0 && c.r < 6.0e4 && c.g >= 0.0 && c.g < 6.0e4 && c.b >= 0.0 && c.b < 6.0e4) ? c : vec3(0.0); }
vec3 tap(vec2 uv){ vec3 c = safe3(texture(uTex, uv).rgb); float br = max(c.r, max(c.g, c.b)); float knee = uThresh * 0.6;
  float soft = clamp(br - uThresh + knee, 0.0, 2.0 * knee); soft = soft * soft / (4.0 * knee + 1e-4);
  float contrib = max(soft, br - uThresh) / max(br, 1e-4); return min(c * contrib, vec3(60.0)); }
void main(){ vec2 h = uTexel; o = vec4((tap(vUv + vec2(-h.x,-h.y)) + tap(vUv + vec2(h.x,-h.y)) + tap(vUv + vec2(-h.x,h.y)) + tap(vUv + vec2(h.x,h.y))) * 0.25, 1.0); }`;
const FS_DOWN = H + `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel;
void main(){ vec2 h = uTexel;
  vec3 s = texture(uTex, vUv).rgb * 4.0;
  s += texture(uTex, vUv + vec2(-h.x,-h.y)).rgb + texture(uTex, vUv + vec2(h.x,-h.y)).rgb;
  s += texture(uTex, vUv + vec2(-h.x,h.y)).rgb + texture(uTex, vUv + vec2(h.x,h.y)).rgb;
  o = vec4(s / 8.0, 1.0); }`;
const FS_UP = H + `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uW;
void main(){ vec2 h = uTexel;
  vec3 s = texture(uTex, vUv + vec2(-h.x*2.0, 0.0)).rgb + texture(uTex, vUv + vec2(h.x*2.0, 0.0)).rgb;
  s += texture(uTex, vUv + vec2(0.0, -h.y*2.0)).rgb + texture(uTex, vUv + vec2(0.0, h.y*2.0)).rgb;
  s += (texture(uTex, vUv + vec2(-h.x,-h.y)).rgb + texture(uTex, vUv + vec2(h.x,-h.y)).rgb + texture(uTex, vUv + vec2(-h.x,h.y)).rgb + texture(uTex, vUv + vec2(h.x,h.y)).rgb) * 2.0;
  o = vec4(s / 12.0 * uW, 1.0); }`;
/* Eye comfort: the last step of the bloom pyramid is a tiny picture of all the strong light in view. Its average says how
   dazzling the frame is, and the exposure comes down with it, the way a pupil closes. Read three times a frame, not per pixel. */
const VS_COMP = H + `
out vec2 vUv; flat out float vEye; uniform sampler2D uTiny; uniform float uEye;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  float g = 0.0;
  for (int i = 0; i < 9; i++) { vec3 c = textureLod(uTiny, (vec2(float(i % 3), float(i / 3)) + 0.5) / 3.0, 0.0).rgb; g += min(max(c.r, max(c.g, c.b)), 30.0); }
  g = g / 9.0; vEye = uEye > 0.0 && g >= 0.0 ? 1.0 / (1.0 + uEye * g) : 1.0;
}`;
const FS_COMP = H + `
in vec2 vUv; flat in float vEye; out vec4 o;
uniform sampler2D uScene, uBloom; uniform float uBloomStr, uExposure, uTime, uGrain, uVig, uCA, uTone; uniform vec2 uRes;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
// AgX (after T. Sobotka): inset matrix, log2 encoding, sigmoid, a gentle look, outset matrix; returns linear
const mat3 AGX_IN = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                         0.0784335999999992, 0.878468636469772, 0.0784336,
                         0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 AGX_OUT = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                          -0.0980208811401368, 1.15190312639708, -0.0980434501171241,
                          -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
vec3 agxSigmoid(vec3 x) {
  vec3 toe = step(x, vec3(0.60315));
  vec3 s = mix(vec3(0.554311), vec3(-0.506641), toe), p = mix(vec3(3.11931), vec3(2.98110), toe);
  vec3 t = max(1.99032 * (x - 0.60315) / s, vec3(0.0));
  return s * t * pow(1.0 + pow(t, p), -1.0 / p) + 0.49428;
}
vec3 agx(vec3 c) {
  c = AGX_IN * c;
  c = clamp(log2(max(c, vec3(1e-10))), -12.47393, 4.026069);
  c = agxSigmoid((c + 12.47393) / 16.5);
  vec3 lo = 0.49428 * pow(max(c, vec3(0.0)) / 0.49428, vec3(1.14));
  vec3 hi = 1.0 - 0.50572 * pow(max(1.0 - c, vec3(0.0)) / 0.50572, vec3(1.14));
  c = mix(lo, hi, step(vec3(0.49428), c));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + 1.16 * (c - l);
  return pow(clamp(AGX_OUT * c, 0.0, 1.0), vec3(2.2));
}
void main(){
  vec2 dc = vUv - 0.5; float r2 = dot(dc, dc);
  vec3 col;
  if (uCA > 0.0) { vec2 off = dc * r2 * uCA; col = vec3(texture(uScene, vUv - off).r, texture(uScene, vUv).g, texture(uScene, vUv + off).b); }
  else col = texture(uScene, vUv).rgb;
  col = (col.r >= 0.0 && col.r < 6.0e4 && col.g >= 0.0 && col.g < 6.0e4 && col.b >= 0.0 && col.b < 6.0e4) ? col : vec3(0.0);
  col += texture(uBloom, vUv).rgb * uBloomStr;
  col *= uExposure * vEye;
  col = uTone > 0.5 ? aces(col) : agx(col * 1.35);
  col *= mix(1.0, smoothstep(0.75, 0.12, r2), uVig);
  col = pow(col, vec3(1.0 / 2.2));
  // film grain, plus interleaved gradient noise dither so smooth gradients (nebulae, glows) never band
  float n = hash(vUv * uRes + fract(uTime * 7.13) * 311.0) - 0.5;
  vec2 fc = vUv * uRes + vec2(fract(uTime * 3.7) * 61.0);
  float ign = fract(52.9829189 * fract(0.06711056 * fc.x + 0.00583715 * fc.y)) - 0.5;
  col += n * uGrain * 0.035 + ign * (1.6 / 255.0);
  o = vec4(col, 1.0);
}`;

window.SH = { VS_BELT, FS_BELT, VS_FULL, FS_NEBGEN, FS_SKY, VS_SKYSTARS, FS_POINT, VS_GALAXY, FS_GALAXY, FS_BH, VS_BILL, FS_BODY, FS_BODY_MIN, FS_CORONA,
  FS_CLOUDGEN, FS_WORLDGEN, VS_RING, FS_RING, VS_TRAIL, FS_TRAIL, VS_DROP, FS_DROP, VS_PLANE, FS_PLANE, VS_HELIO, FS_HELIO, VS_ISM, FS_ISM,
  VS_FABRIC, FS_FABRIC, FS_PRE, FS_DOWN, FS_UP, VS_COMP, FS_COMP };
})();
