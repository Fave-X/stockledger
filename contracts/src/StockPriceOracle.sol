// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IStockPriceOracle {
    function getPrice(address token) external view returns (uint64 price6, uint64 updatedAt);
}

/**
 * @title StockPriceOracle
 * @notice On-chain reference stock price board (6-decimal USD scaling).
 * @dev Explicitly labeled testnet mock oracle synced from live StockLedger feeds.
 *      Buying plans read reference prices exclusively from this contract — never
 *      from caller-supplied calldata — preventing spoofed-price limit triggers.
 *      Mainnet production deployments should replace the updater role with a
 *      signed pull-oracle such as Chainlink Data Streams or Pyth.
 */
contract StockPriceOracle is IStockPriceOracle {
    struct PriceFeed {
        uint64 price6;
        uint64 updatedAt;
        bytes32 symbol;
        bool active;
    }

    address public immutable owner;
    address public updater;
    uint64 public maxStaleness;

    mapping(address token => PriceFeed) public feeds;

    event PriceUpdated(address indexed token, bytes32 indexed symbol, uint64 price6, uint64 updatedAt);
    event UpdaterChanged(address indexed newUpdater);
    event MaxStalenessChanged(uint64 newMaxStaleness);

    error Unauthorized();
    error InvalidAddress();
    error InvalidPrice();
    error InvalidStaleness();
    error FeedInactive(address token);
    error StalePrice(address token, uint64 updatedAt, uint64 maxAge);

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyOwnerOrUpdater() {
        if (msg.sender != owner && msg.sender != updater) revert Unauthorized();
        _;
    }

    constructor(address initialUpdater, uint64 initialMaxStaleness) {
        if (initialUpdater == address(0)) revert InvalidAddress();
        if (initialMaxStaleness == 0) revert InvalidStaleness();
        owner = msg.sender;
        updater = initialUpdater;
        maxStaleness = initialMaxStaleness;
        emit UpdaterChanged(initialUpdater);
        emit MaxStalenessChanged(initialMaxStaleness);
    }

    function setUpdater(address newUpdater) external onlyOwner {
        if (newUpdater == address(0)) revert InvalidAddress();
        updater = newUpdater;
        emit UpdaterChanged(newUpdater);
    }

    function setMaxStaleness(uint64 newMaxStaleness) external onlyOwner {
        if (newMaxStaleness == 0) revert InvalidStaleness();
        maxStaleness = newMaxStaleness;
        emit MaxStalenessChanged(newMaxStaleness);
    }

    function setPrice(address token, bytes32 symbol, uint64 price6) external onlyOwnerOrUpdater {
        if (token == address(0)) revert InvalidAddress();
        if (price6 == 0) revert InvalidPrice();
        uint64 nowTs = uint64(block.timestamp);
        feeds[token] = PriceFeed({price6: price6, updatedAt: nowTs, symbol: symbol, active: true});
        emit PriceUpdated(token, symbol, price6, nowTs);
    }

    function getPrice(address token) external view returns (uint64 price6, uint64 updatedAt) {
        PriceFeed memory feed = feeds[token];
        if (!feed.active || feed.price6 == 0) revert FeedInactive(token);
        if (block.timestamp > uint256(feed.updatedAt) + uint256(maxStaleness)) {
            revert StalePrice(token, feed.updatedAt, maxStaleness);
        }
        return (feed.price6, feed.updatedAt);
    }
}
