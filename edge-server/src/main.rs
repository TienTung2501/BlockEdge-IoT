//! Edge Server for IoT Device Authentication
//! 
//! High-performance edge server implementing:
//! - MQTT broker for device communication
//! - CoAP server for constrained devices
//! - ChaCha20-Poly1305 encryption
//! - 3-phase authentication protocol
//! - HoBAC access control

use anyhow::Result;
use std::sync::Arc;
use tokio::sync::RwLock;
use tracing::{info, Level};
use tracing_subscriber::FmtSubscriber;

mod config;
mod crypto;
mod protocol;
mod mqtt;
mod coap;
mod http;
mod storage;
mod hobac;
mod blockchain;

use config::ServerConfig;
use storage::DeviceRegistry;
use hobac::AccessController;

/// Application state shared across all handlers
pub struct AppState {
    pub config: ServerConfig,
    pub device_registry: Arc<RwLock<DeviceRegistry>>,
    pub access_controller: Arc<AccessController>,
    pub session_manager: Arc<RwLock<protocol::SessionManager>>,
}

#[tokio::main]
async fn main() -> Result<()> {
    // Initialize logging
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .with_target(true)
        .with_thread_ids(true)
        .pretty()
        .init();
    
    info!("╔════════════════════════════════════════════════════════════╗");
    info!("║          IoT Edge Authentication Server v1.0.0              ║");
    info!("╚════════════════════════════════════════════════════════════╝");
    
    // Load configuration
    let config = ServerConfig::load()?;
    info!("Configuration loaded: {:?}", config.server_id);
    
    // Initialize storage
    let device_registry = Arc::new(RwLock::new(
        DeviceRegistry::new(&config.storage_path)?
    ));
    
    // Initialize access controller
    let access_controller = Arc::new(AccessController::new());
    
    // Initialize session manager
    let session_manager = Arc::new(RwLock::new(
        protocol::SessionManager::new(config.session_lifetime)
    ));
    
    // Create shared state
    let state = Arc::new(AppState {
        config: config.clone(),
        device_registry,
        access_controller,
        session_manager,
    });
    
    // Start servers concurrently
    let mqtt_state = Arc::clone(&state);
    let coap_state = Arc::clone(&state);
    let http_state = Arc::clone(&state);
    
    tokio::select! {
        res = mqtt::start_mqtt_broker(mqtt_state) => {
            if let Err(e) = res {
                tracing::error!("MQTT broker error: {}", e);
            }
        }
        res = coap::start_coap_server(coap_state) => {
            if let Err(e) = res {
                tracing::error!("CoAP server error: {}", e);
            }
        }
        res = http::start_http_server(http_state) => {
            if let Err(e) = res {
                tracing::error!("HTTP server error: {}", e);
            }
        }
        _ = tokio::signal::ctrl_c() => {
            info!("Shutting down...");
        }
    }
    
    info!("Server stopped");
    Ok(())
}
