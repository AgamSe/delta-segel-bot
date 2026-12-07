# Multi-stage build for Segel-Bot Central Teacher Server (.NET 8 + embedded Hebrew/RTL dashboard)
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy shared web dashboard assets and server source
COPY server/public ./server/public
COPY teacher-server ./teacher-server

RUN dotnet publish teacher-server/SegelBot.Server.csproj \
    -c Release \
    -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./

ENV PORT=3847
ENV DATA_DIR=/app/data
ENV ENABLE_DISCOVERY=false
ENV ALLOW_LOCALHOST_NO_AUTH=false
ENV OPEN_BROWSER=false

EXPOSE 3847
VOLUME ["/app/data"]

ENTRYPOINT ["dotnet", "SegelBotServer.dll"]
