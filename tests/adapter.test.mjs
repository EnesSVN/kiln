import assert from "node:assert/strict";
import test from "node:test";
import { puckDataToSite, siteToPuckData } from "../.test-build/puck/adapter.js";

/**
 * Adapter, çıktı JSON'unu Puck'a bağlamayan sınır.
 *
 * Site : { id, type, props }        — id props'un DIŞINDA
 * Puck : { type, props: { ...props, id } }
 *
 * Gidiş-dönüşte kayıp olursa kullanıcının içeriği sessizce değişir; testin
 * asıl işi bu.
 */

const ust = { id: "n1", type: "HeaderMinimal", props: { logo: "Kiln", links: [{ label: "A", href: "/#a" }] } };
const site = {
  id: "site-1",
  version: 2,
  meta: { title: "Başlık", description: "açıklama", lang: "tr" },
  tokens: { radius: 8, spacing: "normal" },
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: [ust, { id: "n2", type: "HeroSplit", props: { title: "Merhaba", image: { src: "/a.svg", alt: "a" } } }],
    },
    {
      slug: "hakkimizda",
      title: "Hakkımızda",
      nodes: [ust, { id: "n3", type: "CTA", props: { title: "Bize yazın" } }],
    },
  ],
};

test("gidiş-dönüş içeriği aynen koruyor", () => {
  const geri = puckDataToSite(siteToPuckData(site), site);
  assert.deepEqual(geri.pages, site.pages);
});

test("meta ve tokens Puck'a girmiyor ama kayboluyor da değil", () => {
  const data = siteToPuckData(site);
  const dizi = JSON.stringify(data);
  assert.ok(!dizi.includes("açıklama"), "meta Puck verisine sızmamalı");
  const geri = puckDataToSite(data, site);
  assert.deepEqual(geri.meta, site.meta);
  assert.deepEqual(geri.tokens, site.tokens);
  assert.equal(geri.id, site.id);
});

test("id props'un içine girip dönüşte çıkıyor", () => {
  const data = siteToPuckData(site);
  assert.equal(data.content[0].props.id, "n1");
  const geri = puckDataToSite(data, site);
  assert.equal(geri.pages[0].nodes[0].id, "n1");
  assert.ok(!("id" in geri.pages[0].nodes[0].props), "id props içinde kalmamalı");
});

test("kök props Puck'ta boş — sahte başlık alanı yok", () => {
  assert.deepEqual(siteToPuckData(site).root, { props: {} });
});

test("id'siz gelen blok tipten türetilmiş kimlik alıyor", () => {
  const data = { root: { props: {} }, content: [{ type: "CTA", props: { title: "x" } }], zones: {} };
  const geri = puckDataToSite(data, site);
  assert.equal(geri.pages[0].nodes[0].id, "CTA-0");
});

test("boş içerik boş node listesi veriyor", () => {
  const geri = puckDataToSite({ root: { props: {} }, content: [], zones: {} }, site);
  assert.deepEqual(geri.pages[0].nodes, []);
  assert.equal(geri.pages[1].nodes.length, 2, "öteki sayfa olduğu gibi kalmalı");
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
  const geri = puckDataToSite(data, site, "hakkimizda");
  assert.equal(geri.pages[0].nodes[0].props.logo, "Yeni logo", "ana sayfadaki kopya da güncellenmeli");
  assert.equal(geri.pages[1].nodes[1].props.title, "Değişti");
  assert.equal(geri.pages[0].nodes[1].props.title, "Merhaba", "ortak olmayan blok yerinde kalmalı");
  assert.notEqual(geri.pages[0].nodes[0].props, geri.pages[1].nodes[0].props, "kopyalar aynı nesneyi paylaşmamalı");
});

test("aynı kimlik farklı tipte ise ortak sayılmıyor", () => {
  const tesaduf = structuredClone(site);
  tesaduf.pages[1].nodes.push({ id: "n2", type: "FAQ", props: { title: "SSS" } });
  const data = siteToPuckData(tesaduf, "");
  data.content[1].props.title = "Yeni hero";
  const geri = puckDataToSite(data, tesaduf, "");
  assert.equal(geri.pages[1].nodes[2].props.title, "SSS");
});
