param containerAppPrincipalId string
param storageAccountName string
param mediaContainerName string
param storageBlobDataContributorRoleId string

resource storageAccount 'Microsoft.Storage/storageAccounts@2026-12-01' existing = {
  name: storageAccountName
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2026-12-01' existing = {
  parent: storageAccount
  name: 'default'
}

resource mediaContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2025-01-01' existing = {
  parent: blobService
  name: mediaContainerName
}

resource appStorageBlobDataContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(mediaContainer.id, containerAppPrincipalId, storageBlobDataContributorRoleId)
  scope: mediaContainer
  properties: {
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      storageBlobDataContributorRoleId
    )
    principalId: containerAppPrincipalId
    principalType: 'ServicePrincipal'
  }
}
