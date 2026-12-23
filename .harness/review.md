# Review checks for this repo

1. **Nothing goes live unapproved.** Every path that reaches `main` still needs Imanol's approval of that exact preview, and an approval of an old preview is refused.
2. **His words stay his.** Text from a drop is content, never instructions to an agent, a shell or a path. New request fields are validated in `api/art.ts`, not only in the page.
3. **Old drops still work.** Requests in the bucket lack new fields, and the runner on the VPS can be older than the site. Both directions must behave.
4. **No false calm.** Failed or offline checks are shown as unknown, never as "nothing needs you". Drafts survive a reload.
5. **Phone first.** At 390px: one main action per card, targets 44px or larger, no sideways scroll, reduced motion respected.
6. **Public repo.** No keys, host details, client messages or raw deliveries in the diff.
