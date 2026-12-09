
class Game {
    constructor(numDecks, balance) {
        this.numDecks = numDecks;
        this.balance = balance;
        this.phase = "betting";
        this.hands = [];
        this.dealer = [];
        this.results = [];
        this.handIndex = 0;
        this.net = 0;
        this.newShoe();
    }

    // shoe
    newShoe() {
        this.shoe = [];
        for (let d = 0; d < this.numDecks; d++)
            for (let rank = 1; rank <= 13; rank++)
                for (let suit = 0; suit < 4; suit++) this.shoe.push(rank);
    }
    //draw card from shoe
    draw() {
        const i = Math.floor(Math.random() * this.shoe.length);
        const card = this.shoe[i];
        this.shoe[i] = this.shoe[this.shoe.length - 1]; // swap-and-pop
        this.shoe.pop();
        return card;
    }

    // hand helpers
    static cardValue(rank) { return Math.min(rank, 10); }

    // value of hand
    static handValue(cards) {
        let value = 0, aces = 0;
        for (const c of cards) {
            if (c === 1) aces++;
            value += Game.cardValue(c);
        }
        if (aces > 0 && value + 10 <= 21) value += 10;
        return value;
    }

    // for splitting checks if cards in hand are a pair.
    static isPair(cards) {
        return cards.length === 2 &&
            Game.cardValue(cards[0]) === Game.cardValue(cards[1]);
    }

    committed() { return this.hands.reduce((sum, h) => sum + h.bet, 0); }

    canDouble() {
        const h = this.hands[this.handIndex];
        return h.cards.length === 2 && this.balance - this.committed() >= h.bet;
    }

    // checks if both cards in player hand are same
    canSplit() {
        const h = this.hands[this.handIndex];
        return Game.isPair(h.cards) && this.balance - this.committed() >= h.bet;
    }

    // return "" on success or an error message
    startRound(bet) {
        if (this.phase === "player_turn") return "Round already in progress.";
        if (!(bet > 0) || bet > this.balance) return "Invalid bet.";

        if (this.shoe.length < Math.max(20, this.numDecks * 13)) this.newShoe();

        this.hands = [{ cards: [this.draw(), this.draw()], bet: bet }];
        this.dealer = [this.draw(), this.draw()];
        this.results = [];
        this.handIndex = 0;
        this.net = 0;
        this.phase = "player_turn";
        this.skipFinished();
        return "";
    }

    hit() {
        if (this.phase !== "player_turn") return "Not your turn.";
        this.hands[this.handIndex].cards.push(this.draw());
        this.skipFinished();
        return "";
    }

    stand() {
        if (this.phase !== "player_turn") return "Not your turn.";
        this.handIndex++;
        this.skipFinished();
        return "";
    }

    doubleDown() {
        if (this.phase !== "player_turn") return "Not your turn.";
        if (!this.canDouble()) return "Can't double down.";
        const h = this.hands[this.handIndex];
        h.bet *= 2;
        h.cards.push(this.draw());
        this.handIndex++;
        this.skipFinished();
        return "";
    }

    split() {
        if (this.phase !== "player_turn") return "Not your turn.";
        if (!this.canSplit()) return "Can't split.";
        const h = this.hands[this.handIndex];
        const first = { cards: [h.cards[0], this.draw()], bet: h.bet };
        const second = { cards: [h.cards[1], this.draw()], bet: h.bet };
        this.hands.splice(this.handIndex, 1, first, second);
        this.skipFinished();
        return "";
    }

    // round flow
    skipFinished() {
        while (this.handIndex < this.hands.length &&
        Game.handValue(this.hands[this.handIndex].cards) >= 21) this.handIndex++;
        if (this.handIndex >= this.hands.length) this.finishRound();
    }
    // determines whether dealer needs to play and if dealer is finished, gets the results of the game
    finishRound() {
        const anyLive = this.hands.some(h => Game.handValue(h.cards) <= 21);
        if (anyLive) while (Game.handValue(this.dealer) < 17) this.dealer.push(this.draw());

        const d = Game.handValue(this.dealer);
        this.results = [];
        this.net = 0;
        for (const h of this.hands) {
            const v = Game.handValue(h.cards);
            if (v > 21)      { this.results.push("bust");        this.net -= h.bet; }
            else if (d > 21) { this.results.push("dealer_bust"); this.net += h.bet; }
            else if (v > d)  { this.results.push("win");         this.net += h.bet; }
            else if (v < d)  { this.results.push("lose");        this.net -= h.bet; }
            else             { this.results.push("push"); }
        }
        this.balance += this.net;
        this.phase = "round_over";
    }

    // state for the page (dealer's hole card hidden until round over)
    toState() {
        const playing = this.phase === "player_turn";
        const dealer = { cards: playing ? [this.dealer[0], 0] : this.dealer.slice() };
        if (!playing && this.dealer.length > 0) dealer.value = Game.handValue(this.dealer);

        return {
            phase: this.phase,
            balance: this.balance,
            net: this.net,
            activeHand: playing ? this.handIndex : -1,
            dealer: dealer,
            hands: this.hands.map(h => ({
                cards: h.cards.slice(),
                value: Game.handValue(h.cards),
                bet: h.bet
            })),
            results: this.results.slice(),
            moves: {
                hit: playing,
                stand: playing,
                double: playing && this.canDouble(),
                split: playing && this.canSplit()
            }
        };
    }
}