# Filter the media list by type

## Goal

A user can list only the media items of one or more types by adding `type` to `GET /media`, for example `type=book` or `type=book,game`. The filter works together with the status filter, the sort by rating and paging. Without `type`, the list answers as it does today.

## Behaviour

Done when:

### Filter

1. `GET /media?type=book` returns only items of type `book`.
2. `type` takes a comma-separated list of types: `type=book,game` returns items whose type is any of the listed ones.
3. The accepted values are the media types from `PRD.md`, in lower case: `book`, `movie`, `series`, `game`.
4. `totalItems` and `totalPages` count only the items that match the filter.
5. `GET /media` without `type` answers exactly as before this feature.

### With other parameters

6. `type` works together with `status`, `sort`, `page` and `perPage`. Both filters select the items, the sort orders them, and paging cuts the ordered list into pages.
7. With `type` and `status` together, an item is listed only when it matches both.

### Invalid values

Each case below answers 400, with the problem filed under `errors.type`, the same way an invalid `status` is reported:

8. An unknown value or a value in another case, alone or inside a list: `type=comic`, `type=Book`, `type=books`, `type=book,comic`.
9. An empty value: `type=`.
10. An empty element in the list: `type=book,`, `type=,book`, `type=book,,game`.
11. Spaces around a value: `type=book, game`.
12. When `type` is the only invalid parameter, the contract is the status 400 and the problem under `errors.type`, and nothing else in `errors`. The message text is the standard text of the validation library, the same kind that an invalid `status` gets, and is not part of the contract.

### Unchanged

13. The response body keeps its current shape: `items`, `page`, `perPage`, `totalItems`, `totalPages`. It does not report which types were applied.
14. Every other endpoint answers exactly as before this feature. Unknown query parameters are still ignored.
15. Another user's items never appear in the list, filtered or not.

### Docs

16. `docs/openapi.yaml` describes the `type` query parameter of `GET /media`: the comma-separated format, the accepted values, and a 400 example for an invalid `type`.
17. `PRD.md` gets one rule under Listing: the type filter takes one or more types and lists items of any of them. The lines about the type filter in Features and Out of scope are already changed. The comma-separated format stays in this spec and in `docs/openapi.yaml`, not in `PRD.md`.

### Verification

18. `npm test` covers `GET /media` with HTTP requests against the test database:
    - one type;
    - several types;
    - `totalItems` and `totalPages` count only the filtered items;
    - `type` together with `status`;
    - `type` together with `sort=rating`;
    - `type` together with paging;
    - 400 under `errors.type` for an unknown value, a value in another case, an empty value, an empty element, spaces around a value, and a repeated parameter;
    - a repeated type in the list;
    - all four types;
    - no matching item;
    - another user's items are absent from a filtered list.
19. `npm run docs:lint` reports `docs/openapi.yaml` as valid.
20. When the feature is done, the task line in `ROADMAP.md` is marked done. The line stays.

## Edge cases

- **Repeated parameter** (`type=book&type=game`): 400 under `errors.type`. A list of types goes in one parameter, separated by commas.
- **Repeated type in the list** (`type=book,book`, `type=book,game,book`): allowed; answers the same as the list without the repeat.
- **All four types** (`type=book,movie,series,game`): answers the same as the list without `type`.
- **No item matches** (for example `type=game` when the user has no games): an empty `items` list, with `totalItems` equal to 0.
- **Negated type as a value** (`type=-book`): an unknown value, so 400 under `errors.type`.
- **Negated type as a parameter** (`notType=book`): an unknown query parameter, so it is ignored.
- **Invalid `type` together with another invalid parameter** (`type=comic&perPage=0`): 400; `errors` lists both fields.
- **Page past the last one** (`type=book&page=999`): the same answer as without `type`: an empty `items` list with the real `totalItems` and `totalPages` of the filtered items.

## Out of scope

- Listing every type except some ("all but books").
- Several statuses in one request, such as `status=planned,completed`. The status filter stays as it is.
- Filters other than status and type, and search.
- Changes to any endpoint other than `GET /media`.

## Open questions

None.
