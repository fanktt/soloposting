## ADDED Requirements

### Requirement: Unified saved posts list
The SavedView SHALL display all saved posts (drafts and scheduled) in a single list, sorted with scheduled posts (by `scheduledAt` ascending) appearing first, followed by drafts (`scheduledAt = null`).

#### Scenario: Display mixed list
- **WHEN** the user navigates to the Saved view with 2 scheduled posts and 2 drafts
- **THEN** the list SHALL show scheduled posts first (ordered by nearest date), then the drafts

#### Scenario: Empty state
- **WHEN** there are no saved posts
- **THEN** the view SHALL display "No saved posts yet."

### Requirement: Visual distinction between drafts and scheduled posts
Each list item SHALL visually indicate whether it is a draft or a scheduled post. Scheduled posts SHALL display "Scheduled at {datetime}" formatted. Drafts SHALL display "Draft" as the label.

#### Scenario: Scheduled post card
- **WHEN** a saved post has `scheduledAt` set to a future timestamp
- **THEN** the card SHALL display "Scheduled at Apr 1, 10:00 AM" (formatted datetime)

#### Scenario: Draft card
- **WHEN** a saved post has `scheduledAt = null`
- **THEN** the card SHALL display "Draft" instead of a date

### Requirement: Edit action for drafts
Each draft SHALL have an "Edit" action that loads the draft's content into PostView and sets `editingPostId` so Save updates that draft instead of creating a new one.

#### Scenario: Edit a draft
- **WHEN** the user taps "Edit" on a draft
- **THEN** the system SHALL load the draft's text, visibility, language, and quotePolicy into PostView, set `editingPostId` to that draft's ID, and navigate to PostView

#### Scenario: Edit with unsaved text in composer
- **WHEN** the user taps "Edit" on a draft while PostView has unsaved text
- **THEN** the system SHALL show a confirmation prompt ("Replace current text?") before loading

#### Scenario: Save while editing updates the draft
- **WHEN** the user edits a draft (so `editingPostId` is set) and taps Save in PostView
- **THEN** the system SHALL update that draft's content and clear `editingPostId`

#### Scenario: Post while editing deletes the draft
- **WHEN** the user edits a draft (so `editingPostId` is set) and taps Post in PostView
- **THEN** the system SHALL publish the post and delete the draft from local storage

### Requirement: Delete action with confirmation
Each saved post SHALL have a "Delete" action. The first tap shows "Sure?" confirmation; a second tap within 3 seconds confirms deletion. For scheduled posts, Delete SHALL also call `DELETE /api/v1/scheduled_statuses/:id` before removing locally.

#### Scenario: Delete confirmation flow
- **WHEN** the user taps "Delete" once
- **THEN** the button text SHALL change to "Sure?" for 3 seconds

#### Scenario: Confirmed deletion of a draft
- **WHEN** the user taps "Sure?" within 3 seconds on a draft
- **THEN** the draft SHALL be removed from local storage and the list SHALL update

#### Scenario: Confirmed deletion of a scheduled post
- **WHEN** the user taps "Sure?" within 3 seconds on a scheduled post with `remoteScheduledId`
- **THEN** the system SHALL call `DELETE /api/v1/scheduled_statuses/:id`, remove the post from local storage, and update the list

### Requirement: Schedule action for drafts
Each draft SHALL have a "Schedule" action that presents a datetime picker. After the user selects a valid datetime and confirms, the system SHALL call `POST /api/v1/statuses` with `scheduled_at` and update the draft to scheduled status.

#### Scenario: Schedule a draft
- **WHEN** the user taps "Schedule" on a draft, selects a datetime, and confirms
- **THEN** the system SHALL call the Mastodon API, update the post with `scheduledAt` and `remoteScheduledId`, and refresh the list

#### Scenario: Cancel datetime picker
- **WHEN** the user taps "Schedule" but cancels the picker
- **THEN** the post SHALL remain unchanged as a draft

### Requirement: Reschedule action for scheduled posts
Each scheduled post SHALL have a "Reschedule" action that presents a datetime picker pre-filled with the current schedule time. After the user selects a new datetime and confirms, the system SHALL call `PUT /api/v1/scheduled_statuses/:id` with the new `scheduled_at`.

#### Scenario: Reschedule a post
- **WHEN** the user taps "Reschedule" on a scheduled post, selects a new datetime, and confirms
- **THEN** the system SHALL call `PUT` with the new datetime and update the local `scheduledAt`

#### Scenario: Reschedule returns 404
- **WHEN** the `PUT` request returns 404
- **THEN** the system SHALL clear `remoteScheduledId` and `scheduledAt`, converting the post back to a draft, and show a message "Post already published, converted to draft"

### Requirement: Cancel action for scheduled posts
Each scheduled post SHALL have a "Cancel" action that cancels the server-side schedule and converts the post back to a draft.

#### Scenario: Cancel a scheduled post
- **WHEN** the user taps "Cancel" on a scheduled post
- **THEN** the system SHALL call `DELETE /api/v1/scheduled_statuses/:id`, set `scheduledAt = null` and `remoteScheduledId = null`, and keep the post as a draft

#### Scenario: Cancel returns 404
- **WHEN** the `DELETE` request returns 404
- **THEN** the system SHALL still convert the post to draft state without showing an error

### Requirement: Auto-cleanup of published posts
On entering SavedView, the system SHALL automatically remove any saved posts where `scheduledAt < now` and `remoteScheduledId` is not null. These represent posts that Mastodon has already published.

#### Scenario: Cleanup published posts on mount
- **WHEN** the user navigates to SavedView and there is a saved post with `scheduledAt` = 1 hour ago and `remoteScheduledId = "3221"`
- **THEN** the system SHALL remove that post from local storage before displaying the list

#### Scenario: Drafts are not cleaned up
- **WHEN** the user navigates to SavedView and there is a draft with `scheduledAt = null`
- **THEN** the system SHALL NOT remove the draft

### Requirement: Saved posts count display
The view title SHALL show the current count and maximum (e.g., "Saved (3/5)").

#### Scenario: Title with items
- **WHEN** there are 3 saved posts
- **THEN** the title SHALL display "Saved (3/5)"

### Requirement: Tooltip on disabled Save button
When the PostView Save button is disabled because the saved posts limit is reached, it SHALL display a tooltip "Limit reached (5/5)".

#### Scenario: Tooltip at capacity
- **WHEN** there are 5 saved posts and the user hovers/taps the Save button
- **THEN** a tooltip SHALL display "Limit reached (5/5)"

### Requirement: Navigation from PostView
The PostView bottom bar SHALL show a "Saved" button that navigates to SavedView. This replaces the previously hidden "Drafts" button.

#### Scenario: Navigate to saved posts
- **WHEN** the user taps "Saved" in the PostView bottom bar
- **THEN** the app SHALL navigate to SavedView

### Requirement: No Edit action for scheduled posts
Scheduled posts (with non-null `remoteScheduledId`) SHALL NOT have an "Edit" action. Only drafts can be edited.

#### Scenario: Scheduled post actions
- **WHEN** a saved post has `remoteScheduledId` set
- **THEN** the card SHALL show Reschedule and Cancel actions, but NOT Edit

#### Scenario: Draft actions
- **WHEN** a saved post has `scheduledAt = null`
- **THEN** the card SHALL show Edit, Delete, and Schedule actions

### Requirement: Remove drafts toggle from Settings
The Settings view SHALL NOT include the Drafts on/off toggle. The saved posts feature is always enabled.

#### Scenario: Settings page
- **WHEN** the user opens Settings
- **THEN** there SHALL be no "Drafts" toggle visible
