## ADDED Requirements

### Requirement: Schedule action in SavedView
The system SHALL display a "Schedule" button for each draft in SavedView. Tapping Schedule SHALL present a datetime picker. After the user selects a valid datetime and confirms, the system SHALL call `POST /api/v1/statuses` with `scheduled_at` and update the local post with the returned `ScheduledStatus` ID.

#### Scenario: User schedules a draft
- **WHEN** the user taps Schedule on a draft, selects a datetime, and confirms
- **THEN** the system SHALL call the Mastodon API with `scheduled_at`, store the returned ID as `remoteScheduledId`, and update `scheduledAt` to the selected timestamp

#### Scenario: User cancels the datetime picker
- **WHEN** the user taps Schedule but cancels the datetime picker
- **THEN** the post SHALL remain a draft with `scheduledAt = null`

### Requirement: Mastodon scheduled_at API integration
When the user schedules a draft from SavedView, the system SHALL call `POST /api/v1/statuses` with the `scheduled_at` parameter formatted as an ISO 8601 datetime string, along with the post's text and options (visibility, language, quotePolicy). The system SHALL store the returned `ScheduledStatus.id` as `remoteScheduledId` on the local `SavedPost`. The system SHALL NOT use `GET /api/v1/scheduled_statuses` and SHALL NOT require `read:statuses` OAuth scope.

#### Scenario: Schedule a draft via API
- **WHEN** the user schedules a draft with datetime set to tomorrow 10:00 AM
- **THEN** the API request SHALL include `scheduled_at` with the ISO 8601 value, `status` with the text, and `visibility`/`language` from the saved post, and the returned `ScheduledStatus.id` SHALL be stored locally as `remoteScheduledId`

#### Scenario: Post a draft immediately from PostView
- **WHEN** the user taps Post in PostView (not Schedule from SavedView)
- **THEN** the API request SHALL NOT include the `scheduled_at` parameter

### Requirement: Cancel a scheduled post
When the user taps Cancel on a scheduled post that has a non-null `remoteScheduledId`, the system SHALL call `DELETE /api/v1/scheduled_statuses/:id` to cancel the server-side schedule, then convert the post back to draft state by setting `scheduledAt = null` and `remoteScheduledId = null`. If the server returns 404, the system SHALL still convert to draft state.

#### Scenario: Cancel a server-scheduled post
- **WHEN** the user taps Cancel on a saved post with `remoteScheduledId` = "3221"
- **THEN** the system SHALL call `DELETE /api/v1/scheduled_statuses/3221`, set `scheduledAt = null` and `remoteScheduledId = null`, and keep the post in local storage as a draft

#### Scenario: Server returns 404 on cancel
- **WHEN** the `DELETE` request returns 404
- **THEN** the system SHALL still set `scheduledAt = null` and `remoteScheduledId = null` without showing an error

### Requirement: Reschedule a posted scheduled post
When a saved post has a non-null `remoteScheduledId` and the user changes the schedule date, the system SHALL call `PUT /api/v1/scheduled_statuses/:id` with the new `scheduled_at` value. If the server returns 404, the system SHALL clear `remoteScheduledId` and treat the post as local-only.

#### Scenario: Reschedule to a new time
- **WHEN** the user changes the schedule date on a post with `remoteScheduledId` = "3221"
- **THEN** the system SHALL call `PUT /api/v1/scheduled_statuses/3221` with the new `scheduled_at` and update the local `scheduledAt`

#### Scenario: Server returns 404 on reschedule
- **WHEN** the `PUT` request returns 404
- **THEN** the system SHALL set `remoteScheduledId` to null and update the local `scheduledAt` only

### Requirement: Schedule date validation
The system SHALL validate that any user-specified schedule date is at least 5 minutes in the future (Mastodon API constraint). If the date is too close or in the past, the system SHALL show an error and prevent posting.

#### Scenario: Schedule date too close
- **WHEN** the user attempts to post a scheduled item whose `scheduledAt` is less than 5 minutes from now
- **THEN** the system SHALL display an error message and SHALL NOT send the API request

#### Scenario: Schedule date in the past
- **WHEN** the user attempts to post a scheduled item whose `scheduledAt` is in the past
- **THEN** the system SHALL display an error message and SHALL NOT send the API request

### Requirement: Delete action for drafts and scheduled posts
The system SHALL provide a Delete button for all saved posts. For drafts, Delete SHALL remove the post from local storage. For scheduled posts with `remoteScheduledId`, Delete SHALL call `DELETE /api/v1/scheduled_statuses/:id` then remove from local storage.

#### Scenario: Delete a draft
- **WHEN** the user taps Delete on a draft with `remoteScheduledId = null`
- **THEN** the system SHALL remove it from local storage without any API call

#### Scenario: Delete a scheduled post
- **WHEN** the user taps Delete on a scheduled post with `remoteScheduledId` = "3221"
- **THEN** the system SHALL call `DELETE /api/v1/scheduled_statuses/3221` and remove the post from local storage

#### Scenario: Delete with 404 response
- **WHEN** the `DELETE` request returns 404
- **THEN** the system SHALL proceed with local removal without showing an error
