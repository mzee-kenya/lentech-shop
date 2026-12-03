param location string
param containerAppName string
param containerAppsEnvironmentName string
param containerRegistryName string
param containerImage string = 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'
param databaseHost string
param databaseName string
param keyVaultUri string
param storageAccountName string
param mediaContainerName string
param frontendUrl string
param tags object

var placeholderImage = 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'
var isPlaceholder = containerImage == placeholderImage
var apiFqdn = '${containerAppName}.${appEnvironment.properties.defaultDomain}'
var plainEnvVars = [
  {
    name: 'DB_ENGINE'
    value: 'sqlserver'
  }
  {
    name: 'DB_NAME'
    value: databaseName
  }
  {
    name: 'DB_HOST'
    value: databaseHost
  }
  {
    name: 'DB_PORT'
    value: '1433'
  }
  {
    name: 'DB_AUTHENTICATION'
    value: 'ActiveDirectoryMsi'
  }
  {
    name: 'DJANGO_DEBUG'
    value: 'false'
  }
  {
    name: 'DJANGO_ALLOWED_HOSTS'
    value: apiFqdn
  }
  {
    name: 'FRONTEND_URL'
    value: frontendUrl
  }
  {
    name: 'FRONTEND_ORIGINS'
    value: frontendUrl
  }
  {
    name: 'AZURE_STORAGE_ACCOUNT_NAME'
    value: storageAccountName
  }
  {
    name: 'AZURE_STORAGE_CONTAINER'
    value: mediaContainerName
  }
  {
    name: 'MPESA_ENVIRONMENT'
    value: 'sandbox'
  }
  {
    name: 'LOG_LEVEL'
    value: 'INFO'
  }
]
var secretEnvVars = [
  {
    name: 'DJANGO_SECRET_KEY'
    secretRef: 'django-secret-key'
  }
]

resource appEnvironment 'Microsoft.App/managedEnvironments@2026-07-01' existing = {
  name: containerAppsEnvironmentName
}

resource containerRegistry 'Microsoft.ContainerRegistry/registries@2026-11-01' existing = {
  name: containerRegistryName
}

resource containerApp 'Microsoft.App/containerApps@2026-07-01' = {
  name: containerAppName
  location: location
  tags: tags
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: appEnvironment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: isPlaceholder ? 80 : 8000
        allowInsecure: false
        transport: 'Auto'
      }
      registries: isPlaceholder
        ? []
        : [
            {
              server: containerRegistry.properties.loginServer
              identity: 'system'
            }
          ]
      secrets: isPlaceholder
        ? []
        : [
            {
              name: 'django-secret-key'
              keyVaultUrl: '${keyVaultUri}secrets/django-secret-key'
              identity: 'system'
            }
          ]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: containerImage
          resources: {
            // Azure's fractional CPU value is represented as a string in the ARM payload.
            cpu: any('0.5')
            memory: '1Gi'
          }
          env: concat(plainEnvVars, isPlaceholder ? [] : secretEnvVars)
          probes: isPlaceholder
            ? []
            : [
                {
                  type: 'Startup'
                  initialDelaySeconds: 5
                  periodSeconds: 10
                  failureThreshold: 10
                  timeoutSeconds: 5
                  httpGet: {
                    path: '/api/schema/'
                    port: 8000
                    scheme: 'HTTP'
                  }
                }
                {
                  type: 'Readiness'
                  periodSeconds: 10
                  failureThreshold: 3
                  timeoutSeconds: 5
                  httpGet: {
                    path: '/api/schema/'
                    port: 8000
                    scheme: 'HTTP'
                  }
                }
                {
                  type: 'Liveness'
                  initialDelaySeconds: 20
                  periodSeconds: 30
                  failureThreshold: 3
                  timeoutSeconds: 5
                  httpGet: {
                    path: '/api/schema/'
                    port: 8000
                    scheme: 'HTTP'
                  }
                }
              ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 3
      }
    }
  }
}

output principalId string = containerApp.identity.principalId
output fqdn string = apiFqdn
