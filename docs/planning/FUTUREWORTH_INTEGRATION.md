# FutureWorth integration plan

## Supabase login and authorized registration

Confirm who may approve learners and whether the team needs to preserve existing
accounts. Use invite-only registration as the proposed default. Disable public
signup in Supabase Auth and send invitations through an authorized administrator.
Keep Supabase administrative credentials server-side. Configure approved
redirect URLs and cover expired invitations, password reset, and sign-out.

Have FastAPI validate Supabase access tokens and map the immutable Supabase user
ID to the existing application user ID. Keep ownership of simulations, orders,
portfolios, and quiz progress attached to the application user. Plan an explicit
migration or account-linking flow for existing users before disabling the
password endpoints. Verify that an uninvited user cannot sign up, an invited user
can sign in, and accounts cannot read each other's private data.

## Trade Lab and Portfolio

For signed-in connected mode, route historical Trade Lab through the FastAPI
simulation and order endpoints. Preserve the next-session open rule, hide future
prices, and keep order retries idempotent. Keep the demo and quote-based practice
accounts available with clear labels.

Read positions, cash, performance, and equity history from the same simulation
in connected Portfolio. Verify a buy, a sell, an insufficient-cash rejection,
an advance without a trade, and reload after each operation. Compare displayed
cash and P&L against the API responses. Keep a documented browser-state path
for guest practice.

## Curriculum Coach and transitions

Keep Coach grounded in the curriculum. Expand the short examples and carry the
learner's topic into the destination tool. If connected tutor answers become a
requirement, register the existing router only after verifying the shared auth
dependency, rate limits, and simulation ownership. Test the fallback when the
service is unavailable.

Check Coach → Trade Lab → Portfolio, mission → tool → mission, and browser
Back and Forward on desktop and mobile. Preserve the appropriate practice
account and keyboard focus across navigation. Respect reduced-motion settings.
