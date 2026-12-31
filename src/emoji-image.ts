import { osascriptRunner } from "./dew/runner";

/** Draws an emoji on the key background and returns a PNG data URL. */
export type EmojiRenderer = (emoji: string, centerY: number) => Promise<string>;

// Stream Deck's SVG renderer doesn't reliably draw color emoji, so macOS draws them into a PNG.
const SCRIPT = `
ObjC.import("AppKit");
function run(args) {
	const size = 144;
	const bitmap = $.NSBitmapImageRep.alloc
		.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
			null, size, size, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
	$.NSGraphicsContext.saveGraphicsState;
	$.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(bitmap));

	const color = function (r, g, b) { return $.NSColor.colorWithSRGBRedGreenBlueAlpha(r / 255, g / 255, b / 255, 1); };
	$.NSGradient.alloc.initWithStartingColorEndingColor(color(0x1f, 0x6f, 0x8b), color(0x0d, 0x2b, 0x45))
		.drawInRectAngle($.NSMakeRect(0, 0, size, size), -90);

	const attributes = $.NSMutableDictionary.alloc.init;
	attributes.setObjectForKey($.NSFont.fontWithNameSize("Apple Color Emoji", 58), $.NSFontAttributeName);
	const text = $(args[0]);
	const bounds = text.sizeWithAttributes(attributes);
	const centerY = size - Number(args[1]);
	text.drawAtPointWithAttributes($.NSMakePoint((size - bounds.width) / 2, centerY - bounds.height / 2), attributes);

	$.NSGraphicsContext.restoreGraphicsState;
	const png = 4;
	return bitmap.representationUsingTypeProperties(png, $.NSDictionary.dictionary).base64EncodedStringWithOptions(0).js;
}`;

const cache = new Map<string, Promise<string>>();

export const renderEmoji: EmojiRenderer = (emoji, centerY) => {
	const cacheKey = `${centerY}:${emoji}`;
	let image = cache.get(cacheKey);
	if (!image) {
		image = osascriptRunner
			.runScript(SCRIPT, [emoji, String(centerY)])
			.then((base64) => `data:image/png;base64,${base64}`);
		image.catch(() => cache.delete(cacheKey));
		cache.set(cacheKey, image);
	}
	return image;
};
