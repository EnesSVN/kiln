import { About } from "./About/About";
import { Announcement } from "./Announcement/Announcement";
import { Button } from "./Basic/Button";
import { Heading } from "./Basic/Heading";
import { Paragraph } from "./Basic/Paragraph";
import { Picture } from "./Basic/Picture";
import { BeforeAfter } from "./BeforeAfter/BeforeAfter";
import { Article } from "./Blog/Article";
import { BlogList } from "./Blog/BlogList";
import { PostHeader } from "./Blog/PostHeader";
import { Booking } from "./Booking/Booking";
import { CTA } from "./CTA/CTA";
import { CollectionList } from "./Collection/CollectionList";
import { Columns } from "./Columns/Columns";
import { Carousel } from "./Carousel/Carousel";
import { Comparison } from "./Comparison/Comparison";
import { Contact } from "./Contact/Contact";
import { Countdown } from "./Countdown/Countdown";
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
import { LanguageSwitch } from "./LanguageSwitch/LanguageSwitch";
import { Location } from "./Location/Location";
import { LogoStrip } from "./LogoStrip/LogoStrip";
import { Newsletter } from "./Newsletter/Newsletter";
import { PriceList } from "./PriceList/PriceList";
import { Pricing } from "./Pricing/Pricing";
import { Services } from "./Services/Services";
import { Stats } from "./Stats/Stats";
import { Steps } from "./Steps/Steps";
import { Team } from "./Team/Team";
import { Testimonials } from "./Testimonials/Testimonials";
import { Video } from "./Video/Video";
import { WhatsApp } from "./WhatsApp/WhatsApp";

export {
  About,
  Announcement,
  Button,
  CollectionList,
  Columns,
  Heading,
  Paragraph,
  Picture,
  Article,
  BeforeAfter,
  BlogList,
  Booking,
  CTA,
  Carousel,
  Comparison,
  Contact,
  Countdown,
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
  LanguageSwitch,
  Location,
  LogoStrip,
  Newsletter,
  PostHeader,
  PriceList,
  Pricing,
  Services,
  Stats,
  Steps,
  Team,
  Testimonials,
  Video,
  WhatsApp,
};

export type { AboutProps } from "./About/About";
export type { AnnouncementProps } from "./Announcement/Announcement";
export type { BeforeAfterProps } from "./BeforeAfter/BeforeAfter";
export type { ArticleProps } from "./Blog/Article";
export type { BlogListProps } from "./Blog/BlogList";
export type { PostHeaderProps } from "./Blog/PostHeader";
export type { BookingProps } from "./Booking/Booking";
export type { CTAProps } from "./CTA/CTA";
export type { CarouselProps } from "./Carousel/Carousel";
export type { ComparisonProps } from "./Comparison/Comparison";
export type { ContactProps } from "./Contact/Contact";
export type { CountdownProps } from "./Countdown/Countdown";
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
export type { LanguageSwitchProps } from "./LanguageSwitch/LanguageSwitch";
export type { LocationProps } from "./Location/Location";
export type { LogoStripProps } from "./LogoStrip/LogoStrip";
export type { NewsletterProps } from "./Newsletter/Newsletter";
export type { PriceListProps } from "./PriceList/PriceList";
export type { ButtonProps } from "./Basic/Button";
export type { CollectionListProps } from "./Collection/CollectionList";
export type { ColumnsProps } from "./Columns/Columns";
export type { HeadingProps } from "./Basic/Heading";
export type { ParagraphProps } from "./Basic/Paragraph";
export type { PictureProps } from "./Basic/Picture";
export type { PricingProps } from "./Pricing/Pricing";
export type { ServicesProps } from "./Services/Services";
export type { StatsProps } from "./Stats/Stats";
export type { StepsProps } from "./Steps/Steps";
export type { TeamProps } from "./Team/Team";
export type { TestimonialsProps } from "./Testimonials/Testimonials";
export type { VideoProps } from "./Video/Video";
export type { WhatsAppProps } from "./WhatsApp/WhatsApp";

/**
 * The block registry. The `type` field in site.json matches the key here.
 *
 * The props type is lost here because the JSON<->component boundary is
 * dynamic: every block's props differ. Validation is the schema's job
 * (lib/schema.ts), not the component boundary's.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const blocks: Record<string, React.ComponentType<any>> = {
  Announcement,
  HeaderMinimal,
  HeaderCentered,
  HeaderSplit,
  LanguageSwitch,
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
  Columns,
  Heading,
  Paragraph,
  Picture,
  Button,
  Carousel,
  BeforeAfter,
  Countdown,
  BlogList,
  CollectionList,
  PostHeader,
  Article,
  CTA,
  Booking,
  Newsletter,
  Contact,
  Location,
  WhatsApp,
  Footer,
};
