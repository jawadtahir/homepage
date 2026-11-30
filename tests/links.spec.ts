// Which links open a new tab, tested directly: linkAttrs() is a pure function.
import { expect, test } from "@playwright/test";
import { linkAttrs } from "../src/lib/links";

test("external links open a new tab, local ones do not", () => {
  expect(linkAttrs("https://airel.jawadtahir.de/")).toEqual({ target: "_blank", rel: "noopener" });
  expect(linkAttrs("https://jawadtahir.de/")).toEqual({ target: "_blank", rel: "noopener" });
  expect(linkAttrs("http://example.org/a")).toEqual({ target: "_blank", rel: "noopener" });
  expect(linkAttrs("#now")).toEqual({});
  expect(linkAttrs("/impressum/")).toEqual({});
  expect(linkAttrs("mailto:x@y")).toEqual({});
});
