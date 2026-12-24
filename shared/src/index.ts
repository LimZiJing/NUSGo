export { parseApiOrigin, parseCorsOrigins } from './http/api-origin.ts'
export { LOCAL_DATA_VERSION, parseDataVersion, assertCompatibleDataVersion } from './http/data-version.ts'
export type {
  ApiHealthResponse,
  ApiReadyResponse,
  ApiNotReadyResponse,
  ApiReadinessResponse,
  ApiErrorResponse,
  ApiErrorCode,
} from './http/api-contracts.ts'
export type {
  ApiStopSelection,
  ApiShuttleArrivalsRequest,
  ApiShuttleArrivalsResponse,
  ApiPublicBusArrivalsRequest,
  ApiPublicBusArrivalsResponse,
  ApiShuttleServiceWindowsRequest,
  ApiShuttleServiceWindowsResponse,
  ApiRequestOptions,
  ApiShuttleVehiclesRequest,
  ApiShuttleVehiclesResponse,
  ShuttleVehiclePosition,
} from './http/live-data-contracts.ts'
export { parseApiShuttleVehiclesResponse } from './http/live-vehicles-validation.ts'

export {
  TransitValidationError,
  validateTransitNetwork,
  validateTransitVerificationManifest,
} from './transit/model.ts'
export { validateBusRouteGeometry } from './transit/geometry.ts'
export { validateTransitMapData } from './transit/map-data.ts'
export {
  generateShuttleTimingData,
  SHUTTLE_TIMING_DATA_VERSION,
  SHUTTLE_TIMING_METHOD,
  SHUTTLE_TIMING_METHOD_VERSION,
  SHUTTLE_TIMING_SOURCE,
  SHUTTLE_TIMING_WAITING_POLICY,
  TransitTimingValidationError,
  validateShuttleTimingData,
} from './transit/timing.ts'
export type {
  TransitGeoJsonPosition,
  TransitNetwork,
  TransitNetworkMetadata,
  BusRoute,
  BusRouteGeometry,
  BusRouteGeometryFeature,
  BusRouteGeometryProperties,
  TransitStop,
  TransitVerificationManifest,
} from './transit/types.ts'
export type { ShuttleTimingData, ShuttleTimingMetadata, ShuttleTimingRecord } from './transit/timing.ts'
export {
  validateVenueSourceMap,
  validateFoodLocationMap,
  validateVenueMap,
  composeVenueData,
  validateBuildingCatalogue,
  getVenueCount,
  VenueValidationError,
} from './venue/validation.ts'
export { FOOD_TYPES } from './venue/types.ts'
export type {
  ComposedVenueData,
  FoodLocation,
  FoodLocationMap,
  FoodType,
  FoodVenue,
  GeoLocation,
  RoomVenue,
  RoomVenueSource,
  RoomVenueSourceMap,
  Venue,
  VenueMap,
  WholeBuildingVenueAlias,
} from './venue/types.ts'
export type {
  Building,
  BuildingCatalogue,
  BuildingCatalogueSource,
  BuildingSourceRef,
} from './venue/buildings.ts'
export { WALKING_STOP_GRAPH_VERSION, validateWalkingStopGraph } from './routing/walking-stop-graph.ts'
export type { WalkingStopGraph } from './routing/walking-stop-graph.ts'
export type { WalkingConnection } from './routing/walking-connection.ts'
export type {
  DataFreshness,
  ShuttleArrivalObservation,
  ShuttleHeadwaySeconds,
  ShuttleRouteArrivalData,
  ShuttleArrivalSnapshot,
  ShuttleLoadLevel,
} from './transit/live-arrivals.ts'
export {
  SHUTTLE_LOAD_LEVELS,
  SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS,
  SHUTTLE_VEHICLE_REFRESH_INTERVAL_MS,
  SHUTTLE_ARRIVAL_FRESHNESS_MS,
  SHUTTLE_ARRIVAL_MAX_AGE_MS,
} from './transit/live-arrivals.ts'
export type {
  PublicBusServiceArrivalStatus,
  PublicBusEstimatedArrival,
  PublicBusServiceArrival,
  PublicBusStopArrivalData,
  PublicBusArrivalSnapshot,
} from './transit/public-bus-arrivals.ts'
export {
  PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS,
  PUBLIC_BUS_ARRIVAL_FRESHNESS_MS,
  PUBLIC_BUS_ARRIVAL_MAX_AGE_MS,
} from './transit/public-bus-arrivals.ts'
export type { ShuttleServiceWindow } from './transit/service-hours.ts'

export type { Waypoint, WaypointCoordinate } from './waypoints/waypoint.ts'
export { SINGAPORE_COORDINATE_BOUNDS } from './waypoints/coordinate-bounds.ts'
export {
  COMMUNITY_WAYPOINT_CATEGORIES,
  COMMUNITY_WAYPOINT_PRINTING_SERVICES,
  COMMUNITY_WAYPOINT_READABLE_CATEGORIES,
  COMMUNITY_WAYPOINT_SUBMISSION_TEXT_LIMIT,
  COMMUNITY_WAYPOINT_TEXT_LIMITS,
  RETIRED_COMMUNITY_WAYPOINT_CATEGORIES,
  COMMUNITY_WAYPOINT_VENDING_ITEMS,
  COMMUNITY_WAYPOINT_VENDING_PREP_OPTIONS,
} from './waypoints/community.ts'
export type {
  ActiveCommunityWaypointCategory,
  CommunityWaypoint,
  CommunityWaypointCategory,
  CommunityWaypointDetailsSuggestion,
  CommunityWaypointId,
  CommunityWaypointPrintingService,
  CommunityWaypointVendingItem,
  CommunityWaypointVendingPrep,
} from './waypoints/community.ts'
export type {
  CommunityWaypointSubmission,
  CommunityWaypointSubmissionReceipt,
  ProposedCommunityWaypointFields,
} from './waypoints/community-submission.ts'
export {
  CommunityWaypointGeoJsonValidationError,
  parseCommunityWaypointsGeoJson,
} from './waypoints/community-geojson.ts'

export type {
  TripCoordinate,
  TripEndpoint,
  ApiJourneyPlanningRequest,
  ApiJourneyPlanningResponse,
  ApiJourneyPlanningError,
  ApiJourneyPlanningErrorCode,
  JourneyNoPathReason,
  PathGeometry,
  PathLeg,
  WalkingPathLeg,
  BusPathLeg,
  PathQuality,
  Path,
  ScoredPathCandidate,
  PathEndpointLocation,
} from './routing/path.ts'
export { parseApiJourneyPlanningResponse } from './routing/validation.ts'

export { createTransitIndex, createTransitNetworkIndex, TransitIndexPreconditionError } from './transit/index.ts'
export type { TransitIndex, TransitNetworkIndex } from './transit/index.ts'
export {
  SHUTTLE_SERVICE_START_GRACE_MINUTES,
  SHUTTLE_SERVICE_HOURS_REFRESH_INTERVAL_MS,
  getNextShuttleServiceStart,
  evaluateShuttleService,
  describeShuttleServiceUnavailable,
  getShuttleServiceUnavailableReason,
} from './transit/service-hours-policy.ts'
export type {
  ShuttleServiceStatus,
  ShuttleServiceEvaluation,
  ShuttleServiceStart,
} from './transit/service-hours-policy.ts'

export {
  PUSH_NOTIFICATION_TOPICS,
  PUSH_NOTIFICATION_TITLE_MAX_LENGTH,
  PUSH_NOTIFICATION_BODY_MAX_LENGTH,
  buildStopDeepLink,
  createAlightReminderPayload,
  buildStopsViewDeepLink,
  parsePushNotificationPayload,
} from './push/notifications.ts'
export type { PushNotificationPayload, PushNotificationTopic } from './push/notifications.ts'
export {
  PUSH_REMINDER_TOPIC,
  PUSH_REMINDER_ID_MAX_LENGTH,
  PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS,
  DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS,
  isPushReminderLeadTimeSeconds,
  parsePushReminderRegistration,
  parsePushReminderRequest,
  parsePushReminderResponse,
  parsePushReminderTarget,
} from './push/reminders.ts'
export type {
  PushReminderLeadTimeSeconds,
  PushReminderRegistration,
  PushReminderRequest,
  PushReminderResponse,
  PushReminderTarget,
  PushReminderTopic,
} from './push/reminders.ts'
export {
  PUSH_ENDPOINT_MAX_LENGTH,
  PUSH_KEY_MAX_LENGTH,
  PUSH_SERVICE_HOSTS,
  PUSH_SUBSCRIPTION_BODY_MAX_BYTES,
  isPushNotificationTopic,
  normalizePushEndpoint,
  normalizePushKey,
  normalizePushRemovalEndpoint,
  parsePushSubscriptionRegistration,
  parsePushSubscriptionUnsubscribeRequest,
} from './push/subscriptions.ts'
export type {
  PushPublicKeyResponse,
  PushSubscriptionKeys,
  PushSubscriptionRegistration,
  PushSubscriptionResponse,
  PushSubscriptionUnsubscribeRequest,
} from './push/subscriptions.ts'
