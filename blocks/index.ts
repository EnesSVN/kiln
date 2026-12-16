import { About } from "./About/About";
import { Announcement } from "./Announcement/Announcement";
import { Article } from "./Blog/Article";
import { BlogList } from "./Blog/BlogList";
import { PostHeader } from "./Blog/PostHeader";
import { CTA } from "./CTA/CTA";
import { Carousel } from "./Carousel/Carousel";
import { Comparison } from "./Comparison/Comparison";
import { Contact } from "./Contact/Contact";
import { FAQ } from "./FAQ/FAQ";
import { Features } from "./Features/Features";
import { Footer } from "./Footer/Footer";
import { Gallery } from "./Gallery/Gallery";
import { HeaderCentered } from "./Header/HeaderCentered";
import { HeaderMinimal } from "./Header/HeaderMinimal";
import { HeaderSplit } from "./Header/HeaderSplit";
import { HeroFull } from "./Hero/HeroFull";
import { HeroSplit } from "./Hero/HeroSplit";
import { HeroText } from "./Hero/HeroText";
import { Location } from "./Location/Location";
import { LogoStrip } from "./LogoStrip/LogoStrip";
import { PriceList } from "./PriceList/PriceList";
import { Pricing } from "./Pricing/Pricing";
import { Services } from "./Services/Services";
import { Stats } from "./Stats/Stats";
import { Steps } from "./Steps/Steps";
import { Team } from "./Team/Team";
import { Testimonials } from "./Testimonials/Testimonials";
import { Video } from "./Video/Video";

export {
  About,
  Announcement,
  Article,
  BlogList,
  CTA,
  Carousel,
  Comparison,
  Contact,
  FAQ,
  Features,
  Footer,
  Gallery,
  HeaderCentered,
  HeaderMinimal,
  HeaderSplit,
  HeroFull,
  HeroSplit,
  HeroText,
  Location,
  LogoStrip,
  PostHeader,
  PriceList,
  Pricing,
  Services,
  Stats,
  Steps,
  Team,
  Testimonials,
  Video,
};

export type { AboutProps } from "./About/About";
export type { AnnouncementProps } from "./Announcement/Announcement";
export type { ArticleProps } from "./Blog/Article";
export type { BlogListProps } from "./Blog/BlogList";
export type { PostHeaderProps } from "./Blog/PostHeader";
export type { CTAProps } from "./CTA/CTA";
export type { CarouselProps } from "./Carousel/Carousel";
export type { ComparisonProps } from "./Comparison/Comparison";
export type { ContactProps } from "./Contact/Contact";
export type { FAQProps } from "./FAQ/FAQ";
export type { FeaturesProps } from "./Features/Features";
export type { FooterProps } from "./Footer/Footer";
export type { GalleryProps } from "./Gallery/Gallery";
export type { HeaderCenteredProps } from "./Header/HeaderCentered";
export type { HeaderMinimalProps } from "./Header/HeaderMinimal";
export type { HeaderSplitProps } from "./Header/HeaderSplit";
export type { HeroFullProps } from "./Hero/HeroFull";
export type { HeroSplitProps } from "./Hero/HeroSplit";
export type { HeroTextProps } from "./Hero/HeroText";
export type { LocationProps } from "./Location/Location";
export type { LogoStripProps } from "./LogoStrip/LogoStrip";
export type { PriceListProps } from "./PriceList/PriceList";
export type { PricingProps } from "./Pricing/Pricing";
export type { ServicesProps } from "./Services/Services";
export type { StatsProps } from "./Stats/Stats";
export type { StepsProps } from "./Steps/Steps";
export type { TeamProps } from "./Team/Team";
export type { TestimonialsProps } from "./Testimonials/Testimonials";
export type { VideoProps } from "./Video/Video";

/**
 * Blok kayıt defteri. site.json'daki `type` alanı buradaki anahtarla eşleşir.
 *
 * Props tipi burada kayboluyor çünkü JSON<->bileşen sınırı dinamik: her bloğun
 * props'u farklı. Doğrulama şemanın işi (lib/schema.ts), bileşen sınırının değil.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const blocks: Record<string, React.ComponentType<any>> = {
  Announcement,
  HeaderMinimal,
  HeaderCentered,
  HeaderSplit,
  HeroSplit,
  HeroFull,
  HeroText,
  About,
  Services,
  Features,
  Steps,
  Gallery,
  Video,
  Stats,
  LogoStrip,
  Team,
  Pricing,
  Comparison,
  PriceList,
  Testimonials,
  FAQ,
  Carousel,
  BlogList,
  PostHeader,
  Article,
  CTA,
  Contact,
  Location,
  Footer,
};
