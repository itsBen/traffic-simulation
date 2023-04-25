class SimulationEventProcessor {
  constructor(config) {
    this.config = config;
    this.nextEventId = 1;
    this.eventLog = [];
    this.eventFilters = {
      car: true,
      trafficLight: true,
      junction: true,
      accelerate: true,
      brake: true,
      stop: true,
      turn: true,
    };
  }

  pruneEventLog() {
    const now = performance.now();
    this.eventLog = this.eventLog.filter(
      (event) =>
        now - event.createdAt <= this.config.overlayLifetimeMs,
    );
  }

  emitEvent({
    entityType,
    entityId,
    eventType,
    x,
    y,
    meta = {},
    message = '',
  }) {
    const event = {
      id: `evt-${this.nextEventId++}`,
      entityType,
      entityId,
      eventType,
      x,
      y,
      meta,
      message,
      createdAt: performance.now(),
    };

    this.eventLog.push(event);
    if (this.eventLog.length > this.config.maxStoredEvents) {
      this.eventLog.splice(
        0,
        this.eventLog.length - this.config.maxStoredEvents,
      );
    }
  }

  emitExternalEvent(event) {
    this.emitEvent(event);
  }

  setEventFilterEnabled(filterKey, enabled) {
    if (
      Object.prototype.hasOwnProperty.call(
        this.eventFilters,
        filterKey,
      )
    ) {
      this.eventFilters[filterKey] = Boolean(enabled);
    }
  }

  shouldShowEvent(event) {
    if (!this.eventFilters[event.entityType]) return false;

    if (
      event.eventType === 'CAR_ACCELERATE' &&
      !this.eventFilters.accelerate
    )
      return false;
    if (event.eventType === 'CAR_BRAKE' && !this.eventFilters.brake)
      return false;
    if (event.eventType === 'CAR_STOP' && !this.eventFilters.stop)
      return false;
    if (event.eventType === 'CAR_TURN' && !this.eventFilters.turn)
      return false;

    return true;
  }

  getLiveLogEvents(limit = 24) {
    const filtered = this.eventLog.filter((event) =>
      this.shouldShowEvent(event),
    );
    return filtered.slice(-limit).reverse();
  }

  getOverlayEvents() {
    const now = performance.now();
    return this.eventLog.filter(
      (event) =>
        now - event.createdAt <= this.config.overlayLifetimeMs &&
        this.shouldShowEvent(event),
    );
  }

  getEventColor(event) {
    if (event.entityType === 'trafficLight') return '#ffd54f';
    if (event.entityType === 'junction') return '#80deea';
    if (event.eventType === 'CAR_STOP') return '#ff5252';
    if (event.eventType === 'CAR_BRAKE') return '#ffab40';
    if (event.eventType === 'CAR_TURN') return '#7c4dff';
    return '#00e676';
  }
}
