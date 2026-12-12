import { describe, expect, it } from "vitest";
import { isAllowedUrl } from "../../core/url";
import {
  cleanPhone,
  directionsLink,
  isSafari,
  mailHref,
  smsHref,
  telHref,
} from "./links";

describe("phone links", () => {
  it("keeps digits and a leading plus", () => {
    expect(cleanPhone("+91 90000 00001")).toBe("+919000000001");
    expect(cleanPhone("(0484) 123-4567")).toBe("04841234567");
  });

  it("refuses numbers that are too short, too long or not numbers", () => {
    for (const bad of ["", "abc", "123", "+", "1234567890123456"])
      expect(cleanPhone(bad)).toBeNull();
  });

  it("builds tel: and sms: links without a body", () => {
    expect(telHref("+91 90000 00001")).toBe("tel:+919000000001");
    expect(smsHref("+91 90000 00001")).toBe("sms:+919000000001");
    expect(telHref("nope")).toBeNull();
  });

  it("never lets markup or extra parts through", () => {
    expect(telHref('+91900000000"><script>')).toBe("tel:+91900000000");
  });

  it("produces links the core allowlist accepts", () => {
    expect(isAllowedUrl(telHref("+91 90000 00001") ?? "")).toBe(true);
    expect(isAllowedUrl(smsHref("+91 90000 00001") ?? "")).toBe(true);
  });
});

describe("mailHref", () => {
  it("accepts a plain address", () => {
    expect(mailHref("justin@mock.test")).toBe("mailto:justin@mock.test");
    expect(isAllowedUrl(mailHref("justin@mock.test") ?? "")).toBe(true);
  });

  it("refuses anything that could add mail headers or break out", () => {
    for (const bad of [
      "a@b.c?bcc=x@y.z",
      "a@b.c&cc=x@y.z",
      "a b@c.d",
      "<x>@y.z",
      "a@b",
      "",
      "a@b.c#frag",
      'a"@b.c',
    ]) {
      expect(mailHref(bad)).toBeNull();
    }
  });
});

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  linuxChrome:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
  firefox:
    "Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  iosChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1",
};

describe("directionsLink", () => {
  it("uses Apple Maps in Safari on iPhone and Mac", () => {
    for (const ua of [UA.iphoneSafari, UA.macSafari]) {
      const link = directionsLink(10.2262, 76.3698, ua);
      expect(link?.provider).toBe("apple");
      expect(link?.href).toBe(
        "https://maps.apple.com/?daddr=10.2262,76.3698&dirflg=d",
      );
    }
  });

  it("uses Google Maps in every other browser, and when the agent is unknown", () => {
    const others = [
      UA.linuxChrome,
      UA.windowsChrome,
      UA.macChrome,
      UA.androidChrome,
      UA.firefox,
      UA.edge,
      UA.samsung,
      UA.iosChrome,
      "",
    ];
    for (const ua of others) {
      const link = directionsLink(10.2262, 76.3698, ua);
      expect(link?.provider).toBe("google");
      expect(link?.href).toBe(
        "https://www.google.com/maps/dir/?api=1&destination=10.2262,76.3698",
      );
    }
  });

  it("detects Safari only when no other browser name is present", () => {
    expect(isSafari(UA.iphoneSafari)).toBe(true);
    expect(isSafari(UA.macSafari)).toBe(true);
    expect(isSafari(UA.macChrome)).toBe(false);
    expect(isSafari("")).toBe(false);
  });

  it("refuses coordinates that are not real", () => {
    expect(directionsLink(91, 0, UA.macSafari)).toBeNull();
    expect(directionsLink(0, 181, "")).toBeNull();
    expect(directionsLink(Number.NaN, 0, "")).toBeNull();
    expect(directionsLink(0, Number.POSITIVE_INFINITY, "")).toBeNull();
  });

  it("produces links the core allowlist accepts", () => {
    for (const ua of [UA.macSafari, UA.linuxChrome])
      expect(isAllowedUrl(directionsLink(10.2, 76.3, ua)?.href ?? "")).toBe(
        true,
      );
  });
});
