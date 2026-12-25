// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {MockNVDAB} from "../src/MockNVDAB.sol";
import {ConfidentialNVDAB} from "../src/ConfidentialNVDAB.sol";

contract ConfidentialNVDABTest is TestFhevm {
    MockNVDAB internal mockToken;
    ConfidentialNVDAB internal cToken;

    uint256 internal aliceKey = 0xA11CE;
    uint256 internal bobKey = 0xB0B;
    uint256 internal charlieKey = 0xC4A7;

    address internal alice;
    address internal bob;
    address internal charlie;

    uint64 internal constant INITIAL_MINT = 1_000 * 1e6; // 1,000 mNVDAB
    uint64 internal constant TRANSFER_AMT = 250 * 1e6;   // 250 cNVDAB
    uint64 internal constant UNWRAP_AMT = 100 * 1e6;     // 100 cNVDAB

    function setUp() public override {
        super.setUp();
        alice = vm.addr(aliceKey);
        bob = vm.addr(bobKey);
        charlie = vm.addr(charlieKey);

        mockToken = new MockNVDAB();
        cToken = new ConfidentialNVDAB(IERC20(address(mockToken)));

        // Mint and approve for Alice
        mockToken.mint(alice, INITIAL_MINT);
        vm.prank(alice);
        mockToken.approve(address(cToken), type(uint256).max);
    }

    function test_DecimalsAndConfig() public view {
        assertEq(mockToken.decimals(), 6);
        assertEq(cToken.decimals(), 6);
        assertEq(cToken.underlying(), address(mockToken));
        assertEq(cToken.rate(), 1);
    }

    function test_WrapTransferDecryptAndAclRefusal() public {
        // 1. Wrap 1,000 mNVDAB -> 1,000 cNVDAB
        vm.prank(alice);
        cToken.wrap(alice, INITIAL_MINT);
        assertEq(mockToken.balanceOf(alice), 0);
        assertEq(mockToken.balanceOf(address(cToken)), INITIAL_MINT);

        euint64 aliceBalHandle = cToken.confidentialBalanceOf(alice);
        uint64 aliceClear = decrypt(aliceBalHandle, address(cToken), aliceKey);
        assertEq(aliceClear, INITIAL_MINT, "Alice balance after wrap mismatch");

        // 2. Confidential transfer of 250 cNVDAB from Alice -> Bob
        (externalEuint64 encTransfer, bytes memory inputProof) =
            encryptUint64(TRANSFER_AMT, address(cToken), alice);

        vm.prank(alice);
        cToken.confidentialTransfer(bob, encTransfer, inputProof);

        // 3. Authorized decrypts succeed
        euint64 aliceAfter = cToken.confidentialBalanceOf(alice);
        euint64 bobAfter = cToken.confidentialBalanceOf(bob);
        assertEq(
            decrypt(aliceAfter, address(cToken), aliceKey),
            INITIAL_MINT - TRANSFER_AMT,
            "Alice balance after transfer mismatch"
        );
        assertEq(
            decrypt(bobAfter, address(cToken), bobKey),
            TRANSFER_AMT,
            "Bob balance after transfer mismatch"
        );

        // 4. Unauthorized third wallet (Charlie) MUST be refused decryption
        bool charlieRejectedAlice = false;
        try this.helperDecrypt(aliceAfter, address(cToken), charlieKey) returns (uint64) {
            charlieRejectedAlice = false;
        } catch {
            charlieRejectedAlice = true;
        }
        assertTrue(charlieRejectedAlice, "Charlie unexpectedly decrypted Alice balance");

        bool charlieRejectedBob = false;
        try this.helperDecrypt(bobAfter, address(cToken), charlieKey) returns (uint64) {
            charlieRejectedBob = false;
        } catch {
            charlieRejectedBob = true;
        }
        assertTrue(charlieRejectedBob, "Charlie unexpectedly decrypted Bob balance");
    }

    function test_TwoPhaseUnwrap() public {
        vm.prank(alice);
        cToken.wrap(alice, INITIAL_MINT);

        // Phase 1: Request unwrap (burns encrypted cNVDAB, marks handle publicly decryptable)
        (externalEuint64 encUnwrap, bytes memory proof) =
            encryptUint64(UNWRAP_AMT, address(cToken), alice);

        vm.prank(alice);
        bytes32 reqId = cToken.unwrap(alice, alice, encUnwrap, proof);

        // Phase 2: Off-chain KMS public decryption + finalizeUnwrap claim
        euint64 unwrapHandle = cToken.unwrapAmount(reqId);
        (uint64 clearUnwrap, bytes memory decryptionProof) =
            decryptPublicWithSignatures(unwrapHandle);

        assertEq(clearUnwrap, UNWRAP_AMT, "Unwrap cleartext mismatch");

        cToken.finalizeUnwrap(reqId, clearUnwrap, decryptionProof);

        assertEq(mockToken.balanceOf(alice), UNWRAP_AMT, "Alice ERC-20 refund mismatch");
        assertEq(
            decrypt(cToken.confidentialBalanceOf(alice), address(cToken), aliceKey),
            INITIAL_MINT - UNWRAP_AMT,
            "Alice cNVDAB balance after unwrap mismatch"
        );
    }

    /// @dev External helper so try/catch can assert decryption reverts cleanly.
    function helperDecrypt(euint64 handle, address contractAddr, uint256 key)
        external
        returns (uint64)
    {
        return decrypt(handle, contractAddr, key);
    }
}
