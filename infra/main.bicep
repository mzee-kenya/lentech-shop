targetScope = 'subscription'

@minLength(1)
@maxLength(64)
param environmentName string

@minLength(1)
param location string

@minLength(1)
param sqlLocation string

param sessionId string
param deployedBy string
param createdAt string
param resourceGroupName string
param storageResourceGroupName string
param appInsightsResourceGroupName string
param containerAppName string
param containerAppsEnvironmentName string
param containerRegistryName string
param sqlServerName string
param sqlDatabaseName string
param keyVaultName string
param storageAccountName string
param mediaContainerName string
param logAnalyticsWorkspaceName string
param appInsightsName string
param frontendUrl string
param deployerObjectId string
param sqlAdministratorObjectId string
param sqlAdministratorDisplayName string
param containerImage string = 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'

@secure()
param djangoSecretKey string

var tags = {
  'app-onboard-skill': 'true'
  'app-onboard-session-id': sessionId
  'created-at': createdAt
  environment: environmentName
  'deployed-by': deployedBy
}

resource logAnalyticsWorkspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' existing = {
  scope: resourceGroup(resourceGroupName)
  name: logAnalyticsWorkspaceName
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' existing = {
  scope: resourceGroup(appInsightsResourceGroupName)
  name: appInsightsName
}

module sql './modules/sql-database.bicep' = {
  name: 'sql-database'
  scope: resourceGroup(resourceGroupName)
  params: {
    location: sqlLocation
    serverName: sqlServerName
    databaseName: sqlDatabaseName
    administratorObjectId: sqlAdministratorObjectId
    administratorDisplayName: sqlAdministratorDisplayName
    tags: tags
  }
}

module keyVault './modules/key-vault.bicep' = {
  name: 'key-vault'
  scope: resourceGroup(resourceGroupName)
  params: {
    location: location
    vaultName: keyVaultName
    djangoSecretKey: djangoSecretKey
    tags: tags
  }
}

module containerApp './modules/container-app.bicep' = {
  name: 'container-app'
  scope: resourceGroup(resourceGroupName)
  params: {
    location: location
    containerAppName: containerAppName
    containerAppsEnvironmentName: containerAppsEnvironmentName
    containerRegistryName: containerRegistryName
    containerImage: containerImage
    databaseHost: sql.outputs.serverFqdn
    databaseName: sqlDatabaseName
    keyVaultUri: keyVault.outputs.vaultUri
    storageAccountName: storageAccountName
    mediaContainerName: mediaContainerName
    frontendUrl: frontendUrl
    tags: tags
  }
}

module roleAssignments './modules/role-assignments.bicep' = {
  name: 'role-assignments'
  scope: resourceGroup(resourceGroupName)
  params: {
    containerAppPrincipalId: containerApp.outputs.principalId
    deployerObjectId: deployerObjectId
    keyVaultName: keyVaultName
    containerRegistryName: containerRegistryName
    storageResourceGroupName: storageResourceGroupName
    storageAccountName: storageAccountName
    mediaContainerName: mediaContainerName
  }
}

output apiFqdn string = containerApp.outputs.fqdn
output sqlServerFqdn string = sql.outputs.serverFqdn
output keyVaultUri string = keyVault.outputs.vaultUri
output logAnalyticsWorkspaceId string = logAnalyticsWorkspace.id
output appInsightsResourceId string = appInsights.id
output storefrontUrl string = frontendUrl
