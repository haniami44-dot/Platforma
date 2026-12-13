# Platforma backend

ASP.NET Core on .NET 10, EF Core, and PostgreSQL. The API listens at
`http://localhost:5000` by default, matching the Angular development proxy.

## Local setup

Create an empty PostgreSQL database and a role with permission to apply migrations.
From `backend/`, export the connection string in your shell and apply the migration
with the EF Core 10 CLI.

```bash
export ConnectionStrings__Platforma='Host=localhost;Database=platforma;Username=platforma;Password=<local password>'
dotnet ef database update --project src/Platforma.Api
dotnet run --project src/Platforma.Api
```

Run Angular with `npm start` from `frontend/` and open
`http://localhost:4200/logowanie`. Its proxy forwards `/api` to this backend.

## Authentication

The backend issues an HTTP-only session cookie. PostgreSQL holds the session and
a hash of its key. Requests that change data need a token from
`GET /api/auth/csrf` in the `X-XSRF-TOKEN` header. The Angular interceptor
handles this. `GET /api/users/me` reads the authenticated account.

In Development, email messages are written to `~/.local/share/platforma/mail`
by default. Open the link in the browser that requested it and confirm on the
page. Set `Auth__DevMailbox` to change the pickup directory. Development
automatically uses regular delivery if you configure an SMTP host.

Set these variables for Google, Microsoft, and production mail.

| Variable | Value |
| --- | --- |
| `Auth__PublicOrigin` | Frontend origin, e.g. `https://platforma.example`. Required in production |
| `Auth__Google__ClientId`, `Auth__Google__ClientSecret` | Google OAuth web app credentials |
| `Auth__Microsoft__ClientId`, `Auth__Microsoft__ClientSecret` | Microsoft Entra web app credentials |
| `Auth__Microsoft__Tenant` | Tenant ID or type. Defaults to `common` for personal and organizational accounts |
| `Auth__Smtp__Host`, `Auth__Smtp__Port`, `Auth__Smtp__From` | SMTP with STARTTLS. Port defaults to 587 |
| `Auth__Smtp__Username`, `Auth__Smtp__Password` | SMTP credentials if required |

Register `/api/auth/callback/google` and `/api/auth/callback/microsoft` as **web**
redirect URIs at the frontend origin, because that origin serves the browser and
proxies `/api`. A provider without credentials is disabled. Put secrets in
environment variables or local .NET User Secrets.

The first external sign-in asks for an email confirmation. To add a provider to
an existing account, sign in with an existing method and open **Metody logowania**.
Email claims from external providers are suggestions. They never link accounts.
The migration preserves existing Microsoft issuer/subject identities. If you
change the Microsoft app registration and its subject changes as a result, keep
access through the original registration until the account can be linked.

## Profiles

After signing in, use `GET` and `PUT` at `/api/students/me` or
`/api/employers/me`. The first successful `PUT` sets the profile type. A request
to create the other type returns `409 PROFILE_TYPE_CONFLICT`. In Development, new employers are approved automatically. In other environments a new employer
starts without approval.

## Offers, tasks, and rubrics

The migrations include the categories and skills used by the Angular frontend.
Public clients can browse and filter open offers at `GET /api/offers`. Only the
owner can view a draft or closed offer and read the complete task description.

After a test employer has created a profile, set its `"IsApproved"` field in
the `employers` table to `true` using its `"UserId"`. Then use this API sequence:

1. `POST /api/offers` creates a draft.
2. `POST /api/offers/{offerId}/task` adds its task.
3. `PUT /api/tasks/{taskId}/rubric` sets the criteria.
4. `POST /api/offers/{offerId}/publish` makes the offer public.

## Applications, submissions, and evaluations

A student with a completed profile applies at
`POST /api/tasks/{taskId}/applications`. The start endpoint
`POST /api/applications/{applicationId}/start` returns the complete task and
`endsAt`. Starting at or after the task deadline is blocked. The timer ends
at the earlier of the task deadline and the elapsed time limit.

Send the final response to `POST /api/applications/{applicationId}/submission`
as multipart form data. Late work is accepted and marked. Attachments are stored
in PostgreSQL and downloaded through the authenticated attachment endpoint.
Offer deletion and task or rubric changes are blocked once an application exists.

The owner sees the review queue at
`GET /api/employers/me/applications?status=SubmittedForReview`.
Use `POST /api/submissions/{submissionId}/evaluation` to submit the rubric
evaluation and `POST /api/applications/{applicationId}/next-stage` to record
an invitation. Students can read their own evaluations. See
[`API_CONTRACT.md`](../docs/API_CONTRACT.md) for request and response examples.
