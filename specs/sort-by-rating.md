# Sort the media list by rating

## Goal

A user can list their media items with the highest-rated first, by adding `sort=rating` to `GET /media`. Sorting works together with the status filter and paging. Without `sort`, the list keeps its current order.

## Behaviour

Done when:

### Order

1. `GET /media?sort=rating` returns items by rating from 5 down to 1.
2. Items without a rating (`rating` is `null`) come after every rated item. This group holds every planned and in-progress item, and every completed item without a rating.
3. Items with the same rating, and items in the group without a rating, are ordered newest first by `createdAt`; items with the same `createdAt` are ordered by `id`, larger first.
4. `GET /media` without `sort` keeps its current order: newest first by `createdAt`, then larger `id` first.

### With the filter and paging

5. `sort=rating` works together with `status`, `page` and `perPage`. The filter selects the items, the sort orders them, and paging cuts the ordered list into pages.
6. Walking every page of a sorted list returns each matching item exactly once, with no item repeated or skipped, as long as the list does not change between requests.
7. `totalItems` and `totalPages` are the same with and without `sort=rating`.

### Invalid values

8. `sort` accepts exactly one value: `rating`, in lower case. Any other value answers 400, with the problem filed under `errors.sort`, the same way an invalid `status` is reported. Examples: `sort=title`, `sort=-rating`, `sort=Rating`.
9. An empty value (`sort=`) answers 400 under `errors.sort`.
10. A repeated parameter (`sort=rating&sort=rating`) answers 400 under `errors.sort`, even when every value is `rating`.
11. The contract for an invalid `sort` is the status 400 and the problem under `errors.sort`, and nothing else in `errors`. The message text is the standard text of the validation library, the same kind that an invalid `status` gets, and is not part of the contract. Today it reads `sort: Invalid input: expected "rating"`.

### Unchanged

12. The response body keeps its current shape: `items`, `page`, `perPage`, `totalItems`, `totalPages`. It does not report which sort was applied.
13. Every other endpoint, and `GET /media` without `sort`, answers exactly as it did before this feature. Unknown query parameters are still ignored.
14. Another user's items never appear in the list, sorted or not.

### Docs

15. `PRD.md` changes in three places:
    - Features: the media list is described as paged, with an optional status filter and an optional sort by rating.
    - Listing: a rule states the rating order: ratings from 5 down to 1, items without a rating last, and items with the same rating newest first.
    - Out of scope: "sort options" becomes "sort options other than by rating".
16. `docs/openapi.yaml` describes `GET /media` with:
    - a `sort` query parameter whose only value is `rating`;
    - next to it, the order rules from items 1 to 4;
    - a 400 example `unknownSort` for `sort=title`, with the problem under `errors.sort` and the real message the API sends.

### Verification

17. `npm test` covers `GET /media` with HTTP requests against the test database:
    - ratings from 5 down to 1, items without a rating last;
    - items with the same rating, newest first, then larger `id` first;
    - the order without `sort`;
    - `sort=rating` together with `status`;
    - `sort=rating` together with `status` and paging in one request;
    - walking every page returns each item once;
    - `totalItems` and `totalPages` are the same with and without `sort`;
    - 400 under `errors.sort` for an unknown, an empty and a repeated `sort`;
    - another user's items are absent from a sorted list.
18. `npm run docs:lint` reports `docs/openapi.yaml` as valid.
19. When the feature is done, the task line in `ROADMAP.md` is marked done. The line stays.

## Edge cases

- **Filter where no item has a rating** (`status=planned&sort=rating` or `status=in_progress&sort=rating`): every item is in the group without a rating, so the order equals the default order.
- **Completed items without a rating** (`status=completed&sort=rating`): they come after the rated completed items, newest first.
- **Every item has the same rating**: the order equals the default order.
- **Page past the last one** (`sort=rating&page=999`): the same answer as without `sort`: an empty `items` list with the real `totalItems` and `totalPages`.
- **Empty list**: `sort=rating` returns an empty `items` list, the same as without `sort`.
- **Invalid `sort` together with another invalid parameter** (`sort=title&perPage=0`): 400; `errors` lists both fields.
- **Rating changes between page requests**: an item can move to another page; item 6 does not cover this case.

## Out of scope

- Sorting from 1 up to 5, and any parameter to choose the direction, such as `order`.
- Sorting by any field other than rating.
- Filtering by type, from `ROADMAP.md`.
- Search and filters other than status.
- Reporting the applied sort in the response.

## Open questions

None.
