# rafiq. : le covoiturage au Maroc

**rafiq.** est une application web de covoiturage entre les villes du Maroc. Les conducteurs publient leurs trajets, les passagers réservent des places, et le conducteur confirme ou refuse chaque demande.

Projet réalisé en équipe pour le sujet *« Plateforme de réservation en ligne avec pipeline DevOps »* : application en microservices, conteneurs Docker, intégration continue avec GitHub Actions, déploiement sur Kubernetes et supervision avec Prometheus et Grafana.

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Démarrage rapide avec Docker Compose](#démarrage-rapide-avec-docker-compose)
- [Développement du frontend](#développement-du-frontend)
- [Tests](#tests)
- [Intégration continue](#intégration-continue-github-actions)
- [Déploiement sur Kubernetes](#déploiement-sur-kubernetes)
- [Supervision](#supervision-prometheus-et-grafana)
- [Organisation du travail](#organisation-du-travail)
- [Équipe](#équipe)

## Fonctionnalités

- **Comptes et profils** : inscription avec vérification de l'e-mail et du téléphone, connexion Google, profil modifiable. Un membre peut être passager, conducteur, ou les deux. Un conducteur ne peut pas redevenir simple passager.
- **Trajets** : le conducteur publie un trajet (villes, lieux, date, heures, prix par personne, places, véhicule). Les passagers recherchent par départ, destination et date, avec filtres et tri. Les trajets passés ne sont plus proposés.
- **Réservations** : le passager choisit le nombre de places et envoie une demande. Le prix est celui fixé par le conducteur. Le conducteur confirme ou refuse. Les places ne sont retirées qu'à la confirmation et sont rendues en cas d'annulation. Les réservations sont classées en *À venir*, *En attente*, *Terminés* et *Refusées / annulées*.
- **Notifications en temps réel** : une cloche affiche les événements (demande, confirmation, refus, annulation). Les notifications sont marquées comme lues à l'ouverture de la cloche, et on peut en sélectionner plusieurs pour les supprimer.
- **Messagerie** : discussion entre conducteur et passager. On peut copier ou supprimer un message (pour soi, ou pour tout le monde pour ses propres messages), sélectionner plusieurs messages, ou effacer toute la discussion de son côté.
- **Trois langues** : français, anglais et arabe, avec affichage de droite à gauche pour l'arabe.

## Architecture

Chaque service possède sa propre base PostgreSQL. Le navigateur ne parle qu'à la gateway. RabbitMQ transmet les événements entre le service des réservations et celui des notifications.

```mermaid
flowchart LR
    B[Navigateur] --> F[Frontend<br/>React + nginx]
    F --> G[Gateway<br/>:8080]
    G --> U[users-service<br/>:3001]
    G --> T[trips-service<br/>:3002]
    G --> R[bookings-service<br/>:3003]
    G --> N[notifications-service<br/>:3004]
    U --> UD[(users-db)]
    T --> TD[(trips-db)]
    R --> RD[(bookings-db)]
    N --> ND[(notifications-db)]
    R -- événements --> Q{{RabbitMQ}}
    Q --> N
```

| Composant | Rôle | Port (Docker Compose) |
|---|---|---|
| `frontend` | Interface web React, servie par nginx | 3000 |
| `gateway` | Point d'entrée unique vers les services | 8080 |
| `users-service` | Inscription, connexion, profils, vérification | 3001 |
| `trips-service` | Publication et recherche de trajets, places | 3002 |
| `bookings-service` | Demandes, confirmation, annulation | 3003 |
| `notifications-service` | Notifications, messagerie, temps réel (SSE) | 3004 |
| `rabbitmq` | Messages entre services (interface de gestion) | 15672 |
| `prometheus` | Collecte des métriques | 9090 |
| `grafana` | Tableaux de bord | 3030 |

## Technologies

- **Frontend** : React, TypeScript, Vite, Vitest
- **Backend** : Node.js (Express), tests avec Jest
- **Données et messages** : PostgreSQL (une base par service), RabbitMQ
- **Conteneurs** : Docker, Docker Compose
- **CI** : GitHub Actions, images publiées sur Docker Hub
- **Déploiement** : Kubernetes (Minikube), avec Secrets, volumes persistants et sondes de santé
- **Supervision** : Prometheus, Grafana, `prom-client`

## Démarrage rapide avec Docker Compose

Prérequis : [Docker Desktop](https://www.docker.com/products/docker-desktop/) démarré.

```bash
git clone https://github.com/karimahajjioui/projet-covoiturage-DevOps.git
cd projet-covoiturage-DevOps
docker compose up --build -d
docker compose ps
```

Puis ouvrez **http://localhost:3000** et créez un compte avec « S'inscrire » (les bases sont vides au premier démarrage). Pour tester la messagerie et les réservations, créez deux comptes, par exemple l'un dans une fenêtre de navigation privée.

Les variables d'environnement des services sont définies dans `docker-compose.yml`.

Commandes utiles :

```bash
docker compose logs -f gateway     # suivre les logs d'un service
docker compose down                # tout arrêter (les données sont conservées)
docker compose down -v             # tout arrêter ET supprimer les données
```

## Développement du frontend

Le serveur de développement Vite redirige les appels d'API vers la gateway sur `localhost:8080`. Lancez donc d'abord le backend avec Docker Compose, puis :

```bash
cd frontend
npm install
npm run dev
```

Le site est alors disponible sur **http://localhost:5173** et se met à jour à chaque modification.

## Tests

Chaque service backend a ses tests Jest :

```bash
cd services/users-service && npm install && npm test
```

(même commande dans `trips-service`, `bookings-service`, `notifications-service` et `gateway`).

Le frontend a ses tests Vitest et son build de production :

```bash
cd frontend
npm test
npm run build
```

## Intégration continue (GitHub Actions)

Le workflow `.github/workflows/ci.yml` se lance à chaque *push* et *pull request* :

1. **Tests** de chaque service backend et du frontend (en parallèle) ;
2. **Build** du frontend ;
3. **Construction et publication des images Docker** sur Docker Hub (`covoiturage-users-service`, `covoiturage-trips-service`, `covoiturage-bookings-service`, `covoiturage-notifications-service`, `covoiturage-gateway`, `covoiturage-frontend`), après réussite des tests.

Une Pull Request ne peut être fusionnée qu'après relecture et vérifications vertes.

## Déploiement sur Kubernetes

Les manifests sont dans le dossier `k8s/` (un fichier par composant : bases PostgreSQL, RabbitMQ, services, gateway, frontend). Les images utilisent le tag `latest` avec `imagePullPolicy: Always`.

Le déploiement est déclenché **manuellement** après la fusion dans `main` et la réussite de la CI.

```bash
# 1. Démarrer le cluster local
minikube start
kubectl get nodes

# 2. Créer le Secret (une seule fois, avec vos propres valeurs)
kubectl create secret generic app-secrets \
  --from-literal=DB_PASSWORD='<mot-de-passe-base>' \
  --from-literal=JWT_SECRET='<secret-jwt>' \
  --from-literal=RABBITMQ_PASSWORD='<mot-de-passe-rabbitmq>'

# 3. Appliquer les manifests
kubectl apply -f k8s/

# 4. Redémarrer pour récupérer les dernières images
kubectl rollout restart deployment/users-service deployment/trips-service \
  deployment/bookings-service deployment/notifications-service \
  deployment/gateway deployment/frontend
kubectl rollout status deployment/frontend
kubectl get pods

# 5. Ouvrir le site (laisser ce terminal ouvert)
minikube service frontend --url
```

Ne jamais enregistrer les vraies valeurs du Secret dans le dépôt.

## Supervision (Prometheus et Grafana)

Chaque service expose ses métriques avec `prom-client`. Prometheus les collecte et Grafana les affiche.

- Prometheus : http://localhost:9090 (vérifier `/targets`, tous les services doivent être `UP`)
- Grafana : http://localhost:3030

Pour afficher le tableau de bord *rafiq. Supervision* (état des services, disponibilité, mémoire, CPU) :

1. Dans Grafana, ajouter une source de données **Prometheus** avec l'URL `http://prometheus:9090`.
2. *Dashboards*, *New*, *Import*, puis choisir le fichier JSON du tableau de bord.

## Organisation du travail

- La branche `main` contient la version validée et déclenche la publication des images.
- Chaque fonctionnalité est développée sur sa propre branche (`feat/...`, `fix/...`), puis proposée par **Pull Request**, relue par un autre membre de l'équipe et fusionnée.
- Les messages de commit suivent la forme `feat: ...`, `fix: ...`.

## Équipe

| Membre | GitHub |
|---|---|
| Karima Hajjioui | [@karimahajjioui](https://github.com/karimahajjioui) |
| Ilham Qarid | [@ilhamqarid](https://github.com/ilhamqarid) |
| Rim El Otmani | [@ELOTMANIRIM](https://github.com/ELOTMANIRIM) |

© 2026 rafiq. Maroc : projet pédagogique.
