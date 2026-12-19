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

test("gidiş-dönüş içeriği aynen koruyor", () => {
  const back = puckDataToSite(siteToPuckData(site), site);
  assert.deepEqual(back.pages, site.pages);
});

test("meta ve tokens Puck'a girmiyor ama kayboluyor da değil", () => {
  const data = siteToPuckData(site);
  const arrayLiteral = JSON.stringify(data);
  assert.ok(!arrayLiteral.includes("açıklama"), "meta Puck verisine sızmamalı");
  const back = puckDataToSite(data, site);
  assert.deepEqual(back.meta, site.meta);
  assert.deepEqual(back.tokens, site.tokens);
  assert.equal(back.id, site.id);
});

test("id props'un içine girip dönüşte çıkıyor", () => {
  const data = siteToPuckData(site);
  assert.equal(data.content[0].props.id, "n1");
  const back = puckDataToSite(data, site);
  assert.equal(back.pages[0].nodes[0].id, "n1");
  assert.ok(!("id" in back.pages[0].nodes[0].props), "id props içinde kalmamalı");
});

test("kök props Puck'ta boş — sahte başlık alanı yok", () => {
  assert.deepEqual(siteToPuckData(site).root, { props: {} });
});

test("id'siz gelen blok tipten türetilmiş kimlik alıyor", () => {
  const data = { root: { props: {} }, content: [{ type: "CTA", props: { title: "x" } }], zones: {} };
  const back = puckDataToSite(data, site);
  assert.equal(back.pages[0].nodes[0].id, "CTA-0");
});

test("boş içerik boş node listesi veriyor", () => {
  const back = puckDataToSite({ root: { props: {} }, content: [], zones: {} }, site);
  assert.deepEqual(back.pages[0].nodes, []);
  assert.equal(back.pages[1].nodes.length, 2, "öteki sayfa olduğu gibi kalmalı");
});

test("Puck yalnızca seçili sayfayı görüyor", () => {
  const data = siteToPuckData(site, "hakkimizda");
  assert.deepEqual(
    data.content.map((c) => c.props.id),
    ["n1", "n3"],
  );
  assert.ok(!JSON.stringify(data).includes("Merhaba"), "başka sayfanın içeriği tuvale girmemeli");
});

test("bir sayfada düzenlenen ortak blok öteki sayfaya da yazılıyor", () => {
  const data = siteToPuckData(site, "hakkimizda");
  data.content[0].props.logo = "Yeni logo";
  data.content[1].props.title = "Değişti";
  const back = puckDataToSite(data, site, "hakkimizda");
  assert.equal(back.pages[0].nodes[0].props.logo, "Yeni logo", "ana sayfadaki kopya da güncellenmeli");
  assert.equal(back.pages[1].nodes[1].props.title, "Değişti");
  assert.equal(back.pages[0].nodes[1].props.title, "Merhaba", "ortak olmayan blok yerinde kalmalı");
  assert.notEqual(back.pages[0].nodes[0].props, back.pages[1].nodes[0].props, "kopyalar aynı nesneyi paylaşmamalı");
});

test("aynı kimlik farklı tipte ise ortak sayılmıyor", () => {
  const collision = structuredClone(site);
  collision.pages[1].nodes.push({ id: "n2", type: "FAQ", props: { title: "SSS" } });
  const data = siteToPuckData(collision, "");
  data.content[1].props.title = "Yeni hero";
  const back = puckDataToSite(data, collision, "");
  assert.equal(back.pages[1].nodes[2].props.title, "SSS");
});
