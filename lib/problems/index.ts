// Problem prompts + grading rubrics — one authored file per problem.
//
// This content IS the product's moat: the grading dimensions, the reference
// architecture, "what a senior would add", and the likely follow-ups. The model
// is a commodity; these rubrics are not.
//
// Rubric criteria describe PROPERTIES a design achieves, not components it
// contains, so a valid alternative architecture scores full marks. Enforced by
// `npm run check-content` (structure) and `npm run calibrate` (behavior).

import type { Problem } from "./types";

// Fundamentals
import { urlShortener } from "./url-shortener";
import { pastebin } from "./pastebin";
import { rateLimiter } from "./rate-limiter";
import { distributedCounter } from "./distributed-counter";
import { leaderboard } from "./leaderboard";

// Social & messaging
import { chat } from "./chat";
import { slack } from "./slack";
import { newsFeed } from "./news-feed";
import { instagram } from "./instagram";
import { commentSystem } from "./comment-system";
import { notificationService } from "./notification-service";
import { typeaheadSuggestions } from "./typeahead-suggestions";
import { twitterSearch } from "./twitter-search";
import { datingApp } from "./dating-app";

// Media & storage
import { youtube } from "./youtube";
import { liveStreaming } from "./live-streaming";
import { dropbox } from "./dropbox";
import { objectStorage } from "./object-storage";
import { cdn } from "./cdn";
import { imageProcessingPipeline } from "./image-processing-pipeline";

// Commerce
import { paymentSystem } from "./payment-system";
import { digitalWallet } from "./digital-wallet";
import { ticketmaster } from "./ticketmaster";
import { flashSale } from "./flash-sale";
import { hotelBooking } from "./hotel-booking";
import { ecommerceCatalog } from "./ecommerce-catalog";
import { adClickAggregator } from "./ad-click-aggregator";

// Location
import { rideSharing } from "./ride-sharing";
import { foodDelivery } from "./food-delivery";
import { proximityService } from "./proximity-service";
import { mapsRouting } from "./maps-routing";
import { locationSharing } from "./location-sharing";

// Infrastructure
import { distributedCache } from "./distributed-cache";
import { messageQueue } from "./message-queue";
import { keyValueStore } from "./key-value-store";
import { distributedLock } from "./distributed-lock";
import { taskScheduler } from "./task-scheduler";
import { metricsMonitoring } from "./metrics-monitoring";
import { configService } from "./config-service";

// Realtime & collaboration
import { collaborativeEditor } from "./collaborative-editor";
import { collaborativeWhiteboard } from "./collaborative-whiteboard";
import { llmInferenceService } from "./llm-inference-service";
import { onlineJudge } from "./online-judge";
import { videoConferencing } from "./video-conferencing";

// Classics
import { webCrawler } from "./web-crawler";
import { searchEngine } from "./search-engine";
import { calendarScheduling } from "./calendar-scheduling";
import { emailService } from "./email-service";
import { stockExchange } from "./stock-exchange";
import { recommendationSystem } from "./recommendation-system";

export type { Problem, RubricDimension } from "./types";

export const PROBLEMS: Problem[] = [
  // Fundamentals
  urlShortener,
  pastebin,
  rateLimiter,
  distributedCounter,
  leaderboard,
  // Social & messaging
  chat,
  slack,
  newsFeed,
  instagram,
  commentSystem,
  notificationService,
  typeaheadSuggestions,
  twitterSearch,
  datingApp,
  // Media & storage
  youtube,
  liveStreaming,
  dropbox,
  objectStorage,
  cdn,
  imageProcessingPipeline,
  // Commerce
  paymentSystem,
  digitalWallet,
  ticketmaster,
  flashSale,
  hotelBooking,
  ecommerceCatalog,
  adClickAggregator,
  // Location
  rideSharing,
  foodDelivery,
  proximityService,
  mapsRouting,
  locationSharing,
  // Infrastructure
  distributedCache,
  messageQueue,
  keyValueStore,
  distributedLock,
  taskScheduler,
  metricsMonitoring,
  configService,
  // Realtime & collaboration
  collaborativeEditor,
  collaborativeWhiteboard,
  llmInferenceService,
  onlineJudge,
  videoConferencing,
  // Classics
  webCrawler,
  searchEngine,
  calendarScheduling,
  emailService,
  stockExchange,
  recommendationSystem,
];

export const getProblem = (id: string) => PROBLEMS.find((p) => p.id === id);
