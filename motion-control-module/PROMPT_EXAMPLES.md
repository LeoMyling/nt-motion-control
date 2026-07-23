# AI builder prompt examples

NT Motion Control uses Google MediaPipe Tasks Vision for underlying hand and
face landmark detection. MediaPipe provides the runtime and pre-trained models;
NT Motion Control provides the camera lifecycle, interaction logic, smoothing,
calibration, dead zones, state machine, adapters, and integration workflow.

Before connecting motion control, inspect the destination and identify the
existing control point: carousel movement API, playback video's `currentTime`,
CSS custom properties, Three.js object/controller, or animation callback. Keep
the destination's mouse, touch, wheel, keyboard, and render-loop behavior.

Do not edit the MediaPipe model/runtime setup or NT Motion Control internals.
Import `MotionControl` and the closest adapter, pass the existing destination
control point into it, and retain the returned disconnect function for
teardown. Start Hand or Face mode only from an existing user action.

## Carousel

> Inspect how this carousel currently moves. Connect `connectCarousel` to that
> API, preserving all existing controls. Map hand drag to relative movement and
> face X to optional absolute position. Do not change NT Motion Control
> internals.

## Video

> Find the destination playback video. Connect `connectVideoScrubbing` to it;
> do not use the webcam-preview video. Preserve native controls, shortcuts, and
> play/pause behavior.

## CSS hero

> Inspect which hero element owns the effect and its current CSS variables.
> Connect `connectCssVariables` with destination-specific variable names, then
> consume those values in the existing CSS. Do not move selectors into the module.

## Three.js

> Find the object or controller that currently owns Y rotation. Connect it with
> `connectThreeObject` or `connectThreeCallback`. Leave the destination's
> `requestAnimationFrame` and render calls unchanged.

## Custom animation

> Identify the animation's existing update/progress callback. Subscribe with
> `connectMotionCallback`, translate normalized updates there, and disconnect on
> teardown. Do not add destination behavior to the NT Motion Control runtime.

## Product description

> Describe Google MediaPipe Tasks Vision as the provider of hand and face
> landmarks and NT Motion Control as the original interaction and integration
> layer that turns those landmarks into site controls. Do not claim proprietary
> AI, facial recognition, custom-trained models, automatic compatibility with
> every website, perfect tracking, or zero integration. State that camera
> frames are processed locally in the browser.
