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

// --- Expansion set (50 → 100) ---

// Social & content
import { reddit } from "./reddit";
import { tiktok } from "./tiktok";
import { spotify } from "./spotify";
import { twitchChat } from "./twitch-chat";
import { quora } from "./quora";
import { whatsappE2e } from "./whatsapp-e2e";
import { storiesEphemeral } from "./stories-ephemeral";

// Commerce & fintech
import { auctionSystem } from "./auction-system";
import { cryptoExchange } from "./crypto-exchange";
import { fraudDetection } from "./fraud-detection";
import { subscriptionBilling } from "./subscription-billing";
import { inventoryManagement } from "./inventory-management";
import { shippingTracking } from "./shipping-tracking";
import { giftCardSystem } from "./gift-card-system";

// Platform & infrastructure
import { apiGateway } from "./api-gateway";
import { serviceDiscovery } from "./service-discovery";
import { distributedTracing } from "./distributed-tracing";
import { logAggregation } from "./log-aggregation";
import { featureFlags } from "./feature-flags";
import { abTesting } from "./ab-testing";
import { webhookDelivery } from "./webhook-delivery";
import { pubSubSystem } from "./pub-sub-system";
import { idGenerator } from "./id-generator";
import { consensusService } from "./consensus-service";
import { secretsManager } from "./secrets-manager";

// Data & ML
import { dataWarehouse } from "./data-warehouse";
import { etlPipeline } from "./etl-pipeline";
import { changeDataCapture } from "./change-data-capture";
import { vectorSearch } from "./vector-search";
import { contentModeration } from "./content-moderation";
import { spamFilter } from "./spam-filter";
import { translationService } from "./translation-service";
import { imageSearch } from "./image-search";

// Security & identity
import { captchaService } from "./captcha-service";
import { otpService } from "./otp-service";
import { passwordManager } from "./password-manager";
import { dnsService } from "./dns-service";
import { safeBrowsing } from "./safe-browsing";
import { eSignature } from "./e-signature";

// Realtime, media & location
import { cloudGaming } from "./cloud-gaming";
import { screenSharing } from "./screen-sharing";
import { fleetManagement } from "./fleet-management";
import { flightBooking } from "./flight-booking";
import { weatherService } from "./weather-service";
import { matchmaking } from "./matchmaking";
import { multiplayerGameServer } from "./multiplayer-game-server";

// Utility
import { urlUnfurl } from "./url-unfurl";
import { qrCodeService } from "./qr-code-service";
import { backupSystem } from "./backup-system";
import { jobBoard } from "./job-board";

// AI/ML platform
import { ragPipeline } from "./rag-pipeline";
import { mlTrainingPlatform } from "./ml-training-platform";
import { featureStore } from "./feature-store";
import { modelEvalPlatform } from "./model-eval-platform";
import { trainingDataPipeline } from "./training-data-pipeline";
import { annotationPlatform } from "./annotation-platform";
import { apiUsageMetering } from "./api-usage-metering";
import { agentOrchestration } from "./agent-orchestration";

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
  // Social & content
  reddit,
  tiktok,
  spotify,
  twitchChat,
  quora,
  whatsappE2e,
  storiesEphemeral,
  // Commerce & fintech
  auctionSystem,
  cryptoExchange,
  fraudDetection,
  subscriptionBilling,
  inventoryManagement,
  shippingTracking,
  giftCardSystem,
  // Platform & infrastructure
  apiGateway,
  serviceDiscovery,
  distributedTracing,
  logAggregation,
  featureFlags,
  abTesting,
  webhookDelivery,
  pubSubSystem,
  idGenerator,
  consensusService,
  secretsManager,
  // Data & ML
  dataWarehouse,
  etlPipeline,
  changeDataCapture,
  vectorSearch,
  contentModeration,
  spamFilter,
  translationService,
  imageSearch,
  // Security & identity
  captchaService,
  otpService,
  passwordManager,
  dnsService,
  safeBrowsing,
  eSignature,
  // Realtime, media & location
  cloudGaming,
  screenSharing,
  fleetManagement,
  flightBooking,
  weatherService,
  matchmaking,
  multiplayerGameServer,
  // Utility
  urlUnfurl,
  qrCodeService,
  backupSystem,
  jobBoard,
  // AI/ML platform
  ragPipeline,
  mlTrainingPlatform,
  featureStore,
  modelEvalPlatform,
  trainingDataPipeline,
  annotationPlatform,
  apiUsageMetering,
  agentOrchestration,
];

export const getProblem = (id: string) => PROBLEMS.find((p) => p.id === id);
