# mediateka-api: product requirements

## Product

mediateka-api is a REST API where a person keeps their own list of books, movies, series and games, and tracks what they plan, what they are on, and what they finished, with a rating for finished items.

- **Users**: individuals. One account is one person with one personal list.
- **Clients**: no frontend. People use `curl` or any HTTP client.
- **Status**: a learning project. It runs only locally; all data is fictional.

## Features

- **Account**: register (logs in at once), log in, log out, see the current user.
- **Media list**: add an item, see one item, list items (paged, with an optional status filter, an optional type filter and an optional sort by rating), change an item, delete an item.

There are no other features.

## Business rules

### Accounts and privacy

- A user sees and changes only their own items. Another user's item is answered as not found.
- An email belongs to one account. Emails are compared in lower case.
- A password has at least 8 characters.
- A session lasts 7 days from login or registration.
- A failed login gives the same answer whether the email is unknown or the password is wrong.

### Media items

- An item has a title, a type, a status, a rating and a completion date.
- The title is 1 to 100 characters after trimming spaces.
- The type is one of: book, movie, series, game.
- The status is one of: planned, in progress, completed. A new item is planned unless the request says otherwise.
- The same title and type may appear more than once in one list.

### Rating and completion

- The rating is a whole number from 1 to 5.
- Only a completed item has a rating. Sending a rating for an item that is not completed is an error.
- A completed item may have no rating. Once set, a rating can be changed but not cleared.
- The server sets the completion date when an item becomes completed. The user cannot set or change it.
- A change to a completed item that keeps it completed keeps its completion date.
- When an item leaves the completed status, its rating and completion date are removed.

### Listing

- The list shows newest items first.
- The type filter takes one or more types and lists items of any of them.
- A list sorted by rating shows ratings from 5 down to 1, then items without a rating. Items with the same rating, and items without a rating, show newest first.
- A page has 20 items by default and at most 100.
- Unknown query parameters are ignored.

## Out of scope

These were considered and are not wanted now: session cleanup, sliding sessions, logging out of all devices, login rate limits, a maximum password length, filters other than status and type, search, and sort options other than by rating.

## Planned

- Trim spaces around an email before it is validated. Today an email with surrounding spaces is rejected.

## Open questions

- What comes next for the product (tests, a new feature, or fixes) is not decided.
- Whether planned work moves from this file to a separate `ROADMAP.md` is not decided.
