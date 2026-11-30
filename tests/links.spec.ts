// Which links open a new tab, tested directly: linkAttrs() is a pure function.
import { expect, test } from "@playwright/test";
import { linkAttrs } from "../src/lib/links";

test("external links open a new tab, local ones do not", () => {
  const external = { target: "_blank", rel: "noopener", "aria-describedby": "new-tab" };
  expect(linkAttrs("https://airel.jawadtahir.de/")).toEqual(external);
  expect(linkAttrs("https://jawadtahir.de/")).toEqual(external);
  expect(linkAttrs("http://example.org/a")).toEqual(external);
  expect(linkAttrs("#now")).toEqual({});
  expect(linkAttrs("/impressum/")).toEqual({});
  expect(linkAttrs("mailto:x@y")).toEqual({});
});
