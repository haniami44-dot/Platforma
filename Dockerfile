FROM node:24-bookworm-slim AS frontend-build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build
WORKDIR /src/backend
COPY backend/src/Platforma.Api/Platforma.Api.csproj src/Platforma.Api/
RUN dotnet restore src/Platforma.Api/Platforma.Api.csproj
COPY backend/ ./
RUN dotnet publish src/Platforma.Api/Platforma.Api.csproj -c Release --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=backend-build /app ./
COPY --from=frontend-build /src/frontend/dist/frontend/browser ./wwwroot/
ENV URLS=http://0.0.0.0:10000
EXPOSE 10000
USER $APP_UID
ENTRYPOINT ["dotnet", "Platforma.Api.dll"]
