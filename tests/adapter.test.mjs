import assert from "node:assert/strict";
import test from "node:test";
import { puckDataToSite, siteToPuckData } from "../.test-build/puck/adapter.js";

/**
 * The adapter is the boundary that keeps the output JSON from being tied
 * to Puck.
 *
 * Site : { id, type, props }        — id OUTSIDE the props
 * Puck : { type, props: { ...props, id } }
 *
 * If anything is lost on the round trip, the user's content changes
 * silently; that is this test's real job.
 */

const max = { id: "n1", type: "HeaderMinimal", props: { logo: "Kiln", links: [{ label: "A", href: "/#a" }] } };
const site = {
  id: "site-1",
  version: 2,
  meta: { title: "Başlık", description: "açıklama", lang: "tr" },
  tokens: { radius: 8, spacing: "normal" },
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: [max, { id: "n2", type: "HeroSplit", props: { title: "Merhaba", image: { src: "/a.svg", alt: "a" } } }],
    },
    {
      slug: "hakkimizda",
      title: "Hakkımızda",
      nodes: [max, { id: "n3", type: "CTA", props: { title: "Bize yazın" } }],
    },
  ],
};

test("the round trip keeps the content as it is", () => {
  const back = puckDataToSite(siteToPuckData(site), site);
  assert.deepEqual(back.pages, site.pages);
});

test("meta and tokens do not go into Puck, but are not lost either", () => {
  const data = siteToPuckData(site);
  const arrayLiteral = JSON.stringify(data);
  assert.ok(!arrayLiteral.includes("açıklama"), "meta must not leak into the Puck data");
  const back = puckDataToSite(data, site);
  assert.deepEqual(back.meta, site.meta);
  assert.deepEqual(back.tokens, site.tokens);
  assert.equal(back.id, site.id);
});

test("id goes into the props and comes out on the way back", () => {
  const data = siteToPuckData(site);
  assert.equal(data.content[0].props.id, "n1");
  const back = puckDataToSite(data, site);
  assert.equal(back.pages[0].nodes[0].id, "n1");
  assert.ok(!("id" in back.pages[0].nodes[0].props), "id must not stay inside the props");
});

test("the root props are empty in Puck — no fake title field", () => {
  assert.deepEqual(siteToPuckData(site).root, { props: {} });
});

test("a block arriving without an id gets an id derived from its type", () => {
  const data = { root: { props: {} }, content: [{ type: "CTA", props: { title: "x" } }], zones: {} };
  const back = puckDataToSite(data, site);
  assert.equal(back.pages[0].nodes[0].id, "CTA-0");
});

test("empty content gives an empty node list", () => {
  const back = puckDataToSite({ root: { props: {} }, content: [], zones: {} }, site);
  assert.deepEqual(back.pages[0].nodes, []);
  assert.equal(back.pages[1].nodes.length, 2, "the other page must stay as it is");
});

test("Puck sees only the selected page", () => {
  const data = siteToPuckData(site, "hakkimizda");
  assert.deepEqual(
    data.content.map((c) => c.props.id),
    ["n1", "n3"],
  );
  assert.ok(!JSON.stringify(data).includes("Merhaba"), "another page's content must not go onto the canvas");
});

test("a shared block edited on one page is written to the other page too", () => {
  const data = siteToPuckData(site, "hakkimizda");
  data.content[0].props.logo = "Yeni logo";
  data.content[1].props.title = "Değişti";
  const back = puckDataToSite(data, site, "hakkimizda");
  assert.equal(back.pages[0].nodes[0].props.logo, "Yeni logo", "the copy on the home page must be updated too");
  assert.equal(back.pages[1].nodes[1].props.title, "Değişti");
  assert.equal(back.pages[0].nodes[1].props.title, "Merhaba", "the block that is not shared must stay in place");
  assert.notEqual(back.pages[0].nodes[0].props, back.pages[1].nodes[0].props, "the copies must not share the same object");
});

test("the same id with a different type does not count as shared", () => {
  const collision = structuredClone(site);
  collision.pages[1].nodes.push({ id: "n2", type: "FAQ", props: { title: "SSS" } });
  const data = siteToPuckData(collision, "");
  data.content[1].props.title = "Yeni hero";
  const back = puckDataToSite(data, collision, "");
  assert.equal(back.pages[1].nodes[2].props.title, "SSS");
});

test("blocks inside columns survive the round trip, with their ids, all the way down", () => {
  const columns = {
    id: "c1",
    type: "Columns",
    props: {
      count: 2,
      col1: [{ id: "h1", type: "Heading", props: { text: "Başlık" } }],
      col2: [{ id: "p1", type: "Paragraph", props: { text: "Metin" } }],
    },
  };
  const one = { ...site, pages: [{ slug: "", title: "Ana sayfa", nodes: [columns] }] };
  const data = siteToPuckData(one, "");
  // Puck's shape inside the slot too: id in the props.
  assert.deepEqual(data.content[0].props.col1, [{ type: "Heading", props: { text: "Başlık", id: "h1" } }]);
  const back = puckDataToSite(data, one, "");
  assert.deepEqual(back.pages[0].nodes[0], { ...columns, props: { ...columns.props, col3: [], col4: [] } });
});

test("a block inside a column without an id gets one that is not random and does not clash", () => {
  const data = {
    root: { props: {} },
    content: [{ type: "Columns", props: { id: "c1", col1: [{ type: "Heading", props: { text: "A" } }, { type: "Heading", props: { text: "B" } }] } }],
    zones: {},
  };
  const back = puckDataToSite(data, site, "");
  const [a, b] = back.pages[0].nodes[0].props.col1;
  assert.notEqual(a.id, b.id);
  assert.equal(a.id, puckDataToSite(data, site, "").pages[0].nodes[0].props.col1[0].id);
});
