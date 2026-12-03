param location string
param vaultName string
@secure()
param djangoSecretKey string
param tags object

resource keyVault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: vaultName
  location: location
  tags: tags
  properties: {
    sku: {
      family: 'A'
      name: 'standard'
    }
    tenantId: subscription().tenantId
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    networkAcls: {
      defaultAction: 'Allow'
      bypass: 'AzureServices'
    }
  }
}

resource djangoSecret 'Microsoft.KeyVault/vaults/secrets@2026-05-15' = {
  parent: keyVault
  name: 'django-secret-key'
  properties: {
    value: djangoSecretKey
    attributes: {
      enabled: true
    }
  }
}

output vaultUri string = keyVault.properties.vaultUri
output vaultId string = keyVault.id
